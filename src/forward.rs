use crate::{
    Result, host,
    lnbits::extension::{host as wit, utils_lightning as lightning},
    model::{self, Link, Stage, Transfer},
};
use serde_json::{Value, json};

const HISTORY_PAGES: usize = 4;
const FORWARD_CALLS: usize = 3; // balance, LNURL quote and dispatch

pub fn record_payment(input: Value) -> Result {
    let Some((wallet, hash, amount)) = model::incoming(&input) else {
        return Ok(json!({"queued":false}));
    };
    // Only trust the signed amount on a wallet-watch event.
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
    // Respect the default host wallet-call limit. A deep lookup can consume
    // four calls. Leave later rows untouched until there is room to finish.
    let mut remaining = 20;
    let mut count = 0;
    for mut t in rows {
        match t.state {
            Stage::Queued => {
                if remaining < HISTORY_PAGES + FORWARD_CALLS {
                    break;
                }
                remaining -= FORWARD_CALLS;
                forward(&mut t, &mut remaining)?;
            }
            Stage::Attempting | Stage::Pending => {
                if remaining < HISTORY_PAGES {
                    break;
                }
                reconcile(&mut t, &mut remaining)?;
            }
            _ => return Err("Invalid pending payment state."),
        }
        count += 1;
    }
    Ok(json!({"processed":count}))
}

fn forward(t: &mut Transfer, remaining: &mut usize) -> Result<()> {
    // Move past this row if a host failure aborts the invocation. No payment is
    // possible before the outgoing hash and the attempting state are committed.
    let claimed = host::transaction(|tx| {
        let current: Transfer = host::get_in("transfers", &t.id, Some(tx))?;
        if current.state != Stage::Queued || !current.active {
            return Ok(false);
        }
        t.mark(Stage::Unavailable, host::now());
        host::set_in("transfers", t, Some(tx))?;
        Ok(true)
    })?;
    if !claimed {
        return Ok(());
    }
    let rules: Vec<Link> = host::page("links", json!({"wallet":t.wallet}), "id", 1, 0, None)?;
    let Some(rule) = rules.first() else {
        return mark(t, Stage::Cancelled);
    };
    if !t.current(rule) || rule.destination.is_empty() {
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

    mark(t, Stage::Unverified)?;
    // Local mode is pinned to one wallet even if the user's grant is broader.
    // In external mode core enforces the destination policy and rejects a
    // self-payment at dispatch, including through a shared-wallet alias.
    if rule.destination != model::EXTERNAL && !pending_in(&rule.destination, t, remaining) {
        return Ok(());
    }
    // Reserve BEFORE paying. The receiving wallet's watch may fire before
    // pay-invoice returns and its incoming payment need not carry our tag.
    let accepted = host::transaction(|tx| {
        let rules: Vec<Link> =
            host::page("links", json!({"wallet":t.wallet}), "id", 1, 0, Some(tx))?;
        if !rules.first().is_some_and(|r| t.current(r)) {
            t.mark(Stage::Cancelled, host::now());
            host::set_in("transfers", t, Some(tx))?;
            return Ok(false);
        }
        if reserved(&t.outgoing, tx) || host::exists_in("transfers", &t.outgoing, Some(tx)) {
            t.mark(Stage::Reused, host::now());
            host::set_in("transfers", t, Some(tx))?;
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
        return Ok(());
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
        description: memo(t),
        extra,
    });
    if !paid.ok
        && !paid.pending
        && !paid.success
        && paid.checking_id.is_none()
        && paid.payment_hash.is_none()
        && paid.status.is_none()
        && paid.amount_msat == 0
        && paid.fee_msat == 0
    {
        match paid.error.as_deref() {
            Some("Background payments to the same wallet are not allowed.") => {
                return mark(t, Stage::SelfPayment);
            }
            Some("Background payment destination not allowed.") => {
                return mark(t, Stage::Unavailable);
            }
            _ => {}
        }
    }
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

fn memo(t: &Transfer) -> String {
    format!("Scrubbed {}", t.outgoing)
}

// History is paged by checking ID. Bound each scan and fail closed on misses.
fn lookup(
    wallet: &str,
    outgoing: bool,
    t: &Transfer,
    remaining: &mut usize,
) -> Option<wit::HistoryItem> {
    let mut cursor = None;
    for _ in 0..HISTORY_PAGES {
        *remaining -= 1;
        let page = wit::list_payments(&wit::HistoryRequest {
            wallet_id: wallet.into(),
            direction: if outgoing { "outgoing" } else { "incoming" }.into(),
            status: (!outgoing).then(|| "pending".into()),
            tag: outgoing.then(|| "autoforward".into()),
            limit: 100,
            cursor,
        });
        if let Some(item) = page
            .items
            .into_iter()
            .find(|i| i.payment_hash == t.outgoing)
        {
            return Some(item);
        }
        cursor = Some(page.next_cursor?);
    }
    None
}

fn pending_in(wallet: &str, t: &Transfer, remaining: &mut usize) -> bool {
    wallet != t.wallet
        && lookup(wallet, false, t, remaining).is_some_and(|item| {
            item.status == "pending" && item.amount_msat == (t.sats * 1000) as i64
        })
}

fn reconcile(t: &mut Transfer, remaining: &mut usize) -> Result<()> {
    // Never ask for a new quote after a spend may have started.
    // Leave interrupted lookups for review rather than starving the next row.
    t.active = false;
    t.checked = host::now();
    host::set("transfers", t)?;
    if t.checking.is_empty() {
        // A transport exception can hide the outgoing checking ID. A caller
        // cannot establish direction using refresh_payment(hash) alone.
        if let Some(item) = lookup(&t.wallet, true, t, remaining)
            && item.tag.as_deref() == Some("autoforward")
            && item.memo.as_deref() == Some(memo(t).as_str())
            && item.amount_msat == -((t.sats * 1000) as i64)
            && matches!(item.status.as_str(), "success" | "failed" | "pending")
        {
            let result = t.result(
                &item.payment_hash,
                item.amount_msat.unsigned_abs(),
                &item.status,
                item.status == "pending",
                item.status == "success",
            );
            mark(t, result)?;
        }
        return Ok(());
    }
    let checking = t.checking.clone();
    *remaining -= 1;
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
