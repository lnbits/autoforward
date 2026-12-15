use crate::{
    Result, host,
    lnbits::extension::{host as wit, utils_lightning as lightning},
    model::{self, Link, Stage, Transfer},
};
use serde_json::{Value, json};

pub fn record_payment(input: Value) -> Result {
    let Some((wallet, hash, amount)) = model::incoming(&input) else {
        return Ok(json!({"queued":false}));
    };
    // Only the trusted watch event supplies direction. The refresh API loses the sign.
    let bolt11 = input["bolt11"].as_str().ok_or("Missing payment request.")?;
    if invoice_hash(bolt11, amount, false)?.as_str() != hash {
        return Err("Invoice does not match the payment.");
    }
    host::transaction(|tx| {
        if host::exists_in("transfers", hash, Some(tx)) || reserved(hash, tx) {
            return Ok(json!({"queued":false}));
        }
        let rows: Vec<Link> = host::page("links", json!({"wallet":wallet}), "id", 1, 0, Some(tx))?;
        let Some(link) = rows.first() else {
            return Ok(json!({"queued":false}));
        };
        host::set_in("transfers", &Transfer::new(link, hash, amount), Some(tx))?;
        Ok(json!({"queued":true}))
    })
}

pub fn recover(_: Value) -> Result {
    let rows: Vec<Transfer> =
        host::page("transfers", json!({"active":true}), "checked", 4, 0, None)?;
    let count = rows.len();
    for mut t in rows {
        match t.state {
            Stage::Queued => forward(&mut t)?,
            Stage::Attempting | Stage::Pending => reconcile(&mut t)?,
            _ => return Err("Invalid pending payment state."),
        }
    }
    Ok(json!({"processed":count}))
}

fn forward(t: &mut Transfer) -> Result<()> {
    // Move past this row if a host failure aborts the invocation. No payment is
    // possible before the outgoing hash and the attempting state are committed.
    mark(t, Stage::Unavailable)?;
    let rules: Vec<Link> = host::page("links", json!({"wallet":t.wallet}), "id", 1, 0, None)?;
    let Some(rule) = rules.first() else {
        return mark(t, Stage::Cancelled);
    };
    if !t.current(rule) {
        return mark(t, Stage::Cancelled);
    }
    let wallet = wit::wallet_balance(&wit::WalletRequest {
        wallet_id: t.wallet.clone(),
    });
    if !wallet.can_send_payments || wallet.wallet_id != t.wallet {
        return Ok(());
    }
    let settings = wit::settings().user_ui.ok_or("Missing service fees.")?;
    t.sats = model::whole_sats(
        t.amount_msat,
        wallet.balance_msat,
        wallet.withdrawable_msat,
        settings.service_fee,
        settings.service_fee_max,
    );
    if t.sats == 0 {
        return Ok(());
    }
    let quote = wit::pay_lnurl(&wit::LnurlRequest {
        wallet_id: t.wallet.clone(),
        lnurl: rule.payoraddress.clone(),
        amount: t.sats as f64,
        currency: "sat".into(),
        comment: None,
        description: "Scrubbed".into(),
        max_sat: Some(t.sats),
        extra: vec![],
        fetch_only: true,
    });
    if !quote.ok {
        return Ok(());
    }
    let Some(invoice) = quote.payment_request else {
        return Ok(());
    };
    t.outgoing = invoice_hash(&invoice, t.sats * 1000, true)?;
    if t.id == t.outgoing {
        return mark(t, Stage::Reused);
    }

    // The pinned refresh call traps on a miss. Commit a fail-closed state first.
    // A miss must never be treated as proof that the invoice is external.
    mark(t, Stage::Unverified)?;
    let lookup = if rule.destination.is_empty() {
        &t.wallet
    } else {
        &rule.destination
    };
    let pending = wit::refresh_payment(&wit::RefreshPaymentRequest {
        wallet_id: lookup.clone(),
        checking_id: t.outgoing.clone(),
    });
    if lookup == &t.wallet {
        return mark(t, Stage::SelfPayment);
    }
    if pending.payment_hash != t.outgoing
        || pending.amount_msat != t.sats * 1000
        || pending.success
        || !pending.pending
        || pending.status != "pending"
        || pending.fee_msat != 0
    {
        return Ok(());
    }
    // Require an explicit, distinct local Lightning wallet. A watch event for this
    // invoice may arrive before pay-invoice returns, even for another owner.
    let accepted = host::transaction(|tx| {
        if reserved(&t.outgoing, tx) || host::exists_in("transfers", &t.outgoing, Some(tx)) {
            return Ok(false);
        }
        let current: Transfer = host::get_in("transfers", &t.id, Some(tx))?;
        if current.state != Stage::Unverified || current.outgoing != t.outgoing {
            return Ok(false);
        }
        host::set_in(
            "outbound",
            &json!({"id":t.outgoing,"reserved":true}),
            Some(tx),
        )?;
        t.mark(Stage::Attempting, host::now());
        host::set_in("transfers", t, Some(tx))?;
        Ok(true)
    })?;
    if !accepted {
        return mark(t, Stage::Reused);
    }

    let kept = t.amount_msat - t.sats * 1000;
    let extra = if kept > 0 {
        vec![(
            "internal_memo".into(),
            format!("{}.{:03} sats kept for fees", kept / 1000, kept % 1000),
        )]
    } else {
        vec![]
    };
    let paid = wit::pay_invoice(&wit::PayRequest {
        wallet_id: t.wallet.clone(),
        payment_request: invoice,
        max_sat: Some(t.sats),
        description: "Scrubbed".into(),
        extra,
    });
    if !paid.ok
        || paid.payment_hash.as_deref() != Some(&t.outgoing)
        || paid.amount_msat != t.sats * 1000
    {
        return Ok(());
    }
    t.checking = paid.checking_id.unwrap_or_default();
    let result = t.result(
        &t.outgoing,
        paid.amount_msat,
        paid.status.as_deref().unwrap_or(""),
        paid.pending,
        paid.success,
    );
    mark(t, result)
}

fn reconcile(t: &mut Transfer) -> Result<()> {
    // Never ask for a new quote after a spend may have started. Correlate with
    // the host's payment receipt, or core's deterministic internal outgoing ID.
    let checking = if t.checking.is_empty() {
        format!("internal_{}", t.outgoing)
    } else {
        t.checking.clone()
    };
    // Leave interrupted lookups for review rather than starving the next row.
    t.active = false;
    t.checked = host::now();
    host::set("transfers", t)?;
    let p = wit::refresh_payment(&wit::RefreshPaymentRequest {
        wallet_id: t.wallet.clone(),
        checking_id: checking.clone(),
    });
    if p.checking_id != checking {
        return Ok(());
    }
    let result = t.result(
        &p.payment_hash,
        p.amount_msat,
        &p.status,
        p.pending,
        p.success,
    );
    mark(t, result)
}

fn mark(t: &mut Transfer, state: Stage) -> Result<()> {
    t.mark(state, host::now());
    host::set("transfers", t)
}
fn reserved(hash: &str, tx: &str) -> bool {
    wit::storage_get_public(&wit::StorageGetRequest {
        tx_id: Some(tx.into()),
        table: "outbound".into(),
        id: hash.into(),
    })
    .data_json
    .is_some()
}
fn invoice_hash(bolt11: &str, amount: u64, require_fresh: bool) -> Result<String> {
    if bolt11.is_empty() || bolt11.len() > 8192 {
        return Err("Invalid BOLT11 invoice.");
    }
    let request = lightning::Invoice {
        bolt11: bolt11.into(),
    };
    if !lightning::validate_invoice(&request).valid {
        return Err("Invalid BOLT11 invoice.");
    }
    let invoice = lightning::decode_invoice(&request);
    if !invoice.valid
        || invoice.amount_msat != Some(amount)
        || require_fresh && invoice.expires_at.unwrap_or(0) <= host::now()
    {
        return Err("Invalid invoice amount or expiry.");
    }
    invoice
        .payment_hash
        .filter(|s| model::valid_hash(s))
        .ok_or("Invalid payment hash.")
}
