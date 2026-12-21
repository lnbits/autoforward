use crate::Result;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

pub const EXTERNAL: &str = "external";

#[derive(Serialize, Deserialize)]
pub struct Link {
    pub id: String,
    pub wallet: String,
    pub payoraddress: String,
    pub description: String,
    pub destination: String,
    pub revision: String,
}
impl Link {
    pub fn view(&self) -> Value {
        let mut row = json!({"id":self.id,"wallet":self.wallet,"payoraddress":self.payoraddress,"description":self.description});
        if !self.destination.is_empty() {
            row["destination"] = json!(self.destination)
        }
        row
    }
    pub fn validate(&self, wallets: &[Value], prior: Option<&Self>) -> Result<()> {
        let owned = |id: &str| wallets.iter().any(|w| w["value"] == id);
        if !owned(&self.wallet) || prior.is_some_and(|p| p.wallet != self.wallet) {
            return Err("Not your pay link.");
        }
        if self.destination != EXTERNAL
            && (self.wallet == self.destination || !owned(&self.destination))
        {
            return Err("Select a receiving wallet or opt in to external payments.");
        }
        if self.description.is_empty()
            || self.description.len() > 512
            || self.description.contains(char::is_control)
        {
            return Err("Enter a description up to 512 bytes.");
        }
        if !destination_valid(&self.payoraddress) {
            return Err("Enter an LNURL-pay link or Lightning address.");
        }
        Ok(())
    }
}

#[derive(Serialize, Deserialize, PartialEq, Debug, Clone, Copy)]
#[serde(rename_all = "snake_case")]
pub enum Stage {
    Queued,
    Cancelled,
    Unavailable,
    Unverified,
    SelfPayment,
    Reused,
    Attempting,
    Pending,
    Sent,
    Failed,
}
#[derive(Serialize, Deserialize)]
pub struct Transfer {
    pub id: String,
    pub wallet: String,
    pub link_id: String,
    pub revision: String,
    pub state: Stage,
    pub amount_msat: u64,
    pub sats: u64,
    pub checked: u64,
    pub outgoing: String,
    pub checking: String,
    pub active: bool,
}
impl Transfer {
    pub fn new(link: &Link, hash: &str, amount_msat: u64) -> Self {
        Self {
            id: hash.into(),
            wallet: link.wallet.clone(),
            link_id: link.id.clone(),
            revision: link.revision.clone(),
            state: Stage::Queued,
            amount_msat,
            sats: 0,
            checked: 0,
            outgoing: String::new(),
            checking: String::new(),
            active: true,
        }
    }
    pub fn view(&self) -> Value {
        json!({"wallet":self.wallet,"link_id":self.link_id,"state":self.state,"sats":self.sats,"checked":self.checked})
    }
    pub fn current(&self, link: &Link) -> bool {
        self.link_id == link.id && self.revision == link.revision && self.wallet == link.wallet
    }
    pub fn mark(&mut self, state: Stage, now: u64) {
        self.state = state;
        self.checked = now;
        self.active = matches!(state, Stage::Queued | Stage::Attempting | Stage::Pending);
    }
    pub fn result(
        &self,
        hash: &str,
        msat: u64,
        status: &str,
        pending: bool,
        success: bool,
    ) -> Stage {
        if !matches!(self.state, Stage::Attempting | Stage::Pending)
            || self.outgoing != hash
            || hash == self.id
            || msat != self.sats * 1000
        {
            return self.state;
        }
        match (status, pending, success) {
            ("success", false, true) => Stage::Sent,
            ("failed", false, false) => Stage::Failed,
            ("pending", true, false) => Stage::Pending,
            _ => self.state,
        }
    }
}

pub fn incoming(v: &Value) -> Option<(&str, &str, u64)> {
    let hash = v["paymentHash"].as_str()?;
    let wallet = v["walletId"].as_str()?;
    let amount = v["amount"].as_u64()?;
    let tags = [
        &v["tag"],
        &v["extension"],
        &v["extra"]["tag"],
        &v["extra"]["extension"],
        &v["payment"]["tag"],
        &v["payment"]["extra"]["tag"],
        &v["payment"]["extra"]["extension"],
    ];
    if amount == 0
        || amount > 2_100_000_000_000_000_000
        || wallet.is_empty()
        || !valid_hash(hash)
        || v["pending"] != false
        || v["status"] != "success"
        || tags
            .iter()
            .any(|t| matches!(t.as_str(), Some("autoforward" | "scrubbed" | "scrub")))
        || v["payment"]["payment_hash"] != hash
        || v["payment"]["wallet_id"] != wallet
        || v["payment"]["amount"] != amount
        || v["payment"]["status"] != "success"
    {
        return None;
    }
    Some((wallet, hash, amount))
}

pub fn valid_hash(hash: &str) -> bool {
    hash.len() == 64
        && hash
            .bytes()
            .all(|b| b.is_ascii_hexdigit() && !b.is_ascii_uppercase())
}

pub fn whole_sats(receipt: u64, balance: i64, withdrawable: i64, rate: f64, cap: i64) -> u64 {
    if balance <= 0
        || withdrawable <= 0
        || withdrawable > balance
        || !rate.is_finite()
        || !(0.0..=100.0).contains(&rate)
        || cap < 0
    {
        return 0;
    }
    // Match the source's full-payment branch when the wallet has a float.
    // Core enforces the final fee policy at the instant of spending.
    if balance as u64 > receipt {
        return receipt / 1000;
    }
    let mut service = (receipt as f64 / 100.0 * rate) as u64;
    if cap > 0 {
        service = service.min((cap as u64).saturating_mul(1000))
    }
    (withdrawable as u64).saturating_sub(service) / 1000
}

fn destination_valid(value: &str) -> bool {
    if value.is_empty() || value.len() > 2048 || !value.bytes().all(|b| b.is_ascii_graphic()) {
        return false;
    }
    let lower = value.to_ascii_lowercase();
    let text = lower.strip_prefix("lightning:").unwrap_or(&lower);
    if let Some(payload) = text.strip_prefix("lnurl1") {
        return payload.len() > 6
            && payload
                .bytes()
                .all(|b| b"qpzry9x8gf2tvdw0s3jn54khce6mua7l".contains(&b));
    }
    if let Some((scheme, url)) = text.split_once("://") {
        let host = url.split(['/', '?']).next().unwrap_or("");
        return (matches!(scheme, "lnurlp" | "https")
            || scheme == "http" && host.ends_with(".onion"))
            && !url.contains(['@', '#', '\\'])
            && hostname(host);
    }
    let Some((name, domain)) = text.split_once('@') else {
        return false;
    };
    !name.is_empty()
        && name.len() <= 64
        && name
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"._-+".contains(&b))
        && hostname(domain)
}
fn hostname(s: &str) -> bool {
    s.len() <= 253
        && s.contains('.')
        && s.bytes().any(|b| b.is_ascii_alphabetic())
        && s.split('.').all(|label| {
            !label.is_empty()
                && label.len() <= 63
                && !label.starts_with('-')
                && !label.ends_with('-')
                && label
                    .bytes()
                    .all(|b| b.is_ascii_alphanumeric() || b == b'-')
        })
}
