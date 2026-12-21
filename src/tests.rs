use crate::model::*;
use serde_json::json;

fn sample() -> Link {
    Link {
        id: "scrub_a".into(),
        wallet: "a".into(),
        description: "Rent".into(),
        payoraddress: "receive@example.org".into(),
        destination: "b".into(),
        revision: "one".into(),
    }
}
fn wallets() -> Vec<serde_json::Value> {
    vec![json!({"value":"a"}), json!({"value":"b"})]
}
#[test]
fn accepts_lnurl_and_address_forms() {
    for addr in [
        "receive@example.org",
        "lightning:receive@example.org",
        "lnurlp://receiving.example.org/callback",
        "https://receiving.example.org/pay",
        "http://example.onion/pay",
        "LNURL1DP68GURN8GHJ7MRWW4EXCTN0W36X2UM50P6X2UQ",
    ] {
        let mut link = sample();
        link.payoraddress = addr.into();
        link.validate(&wallets(), None).unwrap();
    }
}
#[test]
fn reject_ambiguous_destinations() {
    for bad in [
        "",
        "a@@example.org",
        "a@localhost",
        "a@127.0.0.1",
        "http://127.0.0.1/",
        "lnurlp://user@remote.example/a",
        "a\n@example.org",
        "lnurl1bad",
    ] {
        let mut link = sample();
        link.payoraddress = bad.into();
        assert!(link.validate(&wallets(), None).is_err());
    }
}
#[test]
fn immutable_wallet_and_distinct_destination() {
    let mut link = sample();
    link.destination = "a".into();
    assert!(link.validate(&wallets(), None).is_err());
    link.destination.clear();
    link.wallet = "b".into();
    assert!(link.validate(&wallets(), Some(&sample())).is_err());
    link.wallet = "another".into();
    assert!(link.validate(&wallets(), None).is_err());
}
#[test]
fn edited_rule_never_redirects_old_funds() {
    let mut rule = sample();
    let t = Transfer::new(&rule, &"a".repeat(64), 1000);
    assert!(t.current(&rule));
    rule.revision = "two".into();
    assert!(!t.current(&rule));
}
#[test]
fn fee_reserves_and_rounding() {
    assert_eq!(whole_sats(6300, 12000, 11000, 0., 0), 6);
    assert_eq!(whole_sats(6300, 6400, 3900, 0., 0), 3);
    assert_eq!(whole_sats(100000, 103000, 100500, 3., 0), 97);
    assert_eq!(whole_sats(100000, 106000, 103500, 3., 0), 100);
    assert_eq!(whole_sats(6300, 6300, 5300, 0., 0), 5);
    assert_eq!(whole_sats(100000, 100000, 99000, 3., 0), 96);
    assert_eq!(whole_sats(100000, 100000, 99000, 3., 2), 97);
    assert_eq!(whole_sats(5000, 3500, 2000, 0., 0), 2);
    assert_eq!(whole_sats(999, 999, 999, 0., 0), 0);
    assert_eq!(whole_sats(1000, 1000, 1000, 0., 0), 1);
    assert_eq!(whole_sats(1000, 1000, 0, 0., 0), 0);
    assert_eq!(whole_sats(1000, 1000, 1000, f64::NAN, 0), 0);
    assert_eq!(whole_sats(1000, -100, 0, 0., 0), 0);
}
#[test]
fn settled_inbound_only() {
    let hash = "a".repeat(64);
    let msg = json!({"walletId":"a","paymentHash":hash,"amount":2000,"status":"success","pending":false,
   "payment":{"wallet_id":"a","payment_hash":hash,"amount":2000,"status":"success"}});
    assert_eq!(incoming(&msg), Some(("a", hash.as_str(), 2000)));
    for (k, v) in [
        ("walletId", json!("b")),
        ("amount", json!(-2000)),
        ("paymentHash", json!("b".repeat(64))),
        ("amount", json!(0)),
        ("status", json!("failed")),
        ("pending", json!(true)),
        ("tag", json!("autoforward")),
        ("extra", json!({"tag":"scrubbed"})),
    ] {
        let mut bad = msg.clone();
        bad[k] = v;
        assert!(incoming(&bad).is_none());
    }
}
#[test]
fn no_receipt_details_in_activity() {
    let mut t = Transfer::new(&sample(), &"e".repeat(64), 2000);
    t.outgoing = "f".repeat(64);
    t.checking = "private".into();
    let view = t.view().to_string();
    for secret in [&t.id, &t.outgoing, &t.checking, &t.revision] {
        assert!(!view.contains(secret))
    }
    let saved = serde_json::to_value(t).unwrap();
    let loaded: Transfer = serde_json::from_value(saved).unwrap();
    assert_eq!(loaded.state, Stage::Queued);
}
#[test]
fn receipt_replay_and_unknown_outcomes() {
    let hash = "b".repeat(64);
    let mut t = Transfer::new(&sample(), &"a".repeat(64), 2000);
    t.sats = 2;
    t.outgoing = hash.clone();
    t.mark(Stage::Attempting, 9);
    assert!(t.active);
    assert_eq!(
        t.result(&hash, 2000, "success", true, true),
        Stage::Attempting
    );
    assert_eq!(
        t.result(&hash, 1000, "success", false, true),
        Stage::Attempting
    );
    assert_eq!(
        t.result(&t.id, 2000, "success", false, true),
        Stage::Attempting
    );
    assert_eq!(t.result(&hash, 2000, "failed", false, false), Stage::Failed);
    t.mark(t.result(&hash, 2000, "pending", true, false), 10);
    assert_eq!(t.state, Stage::Pending);
    assert!(t.active);
    t.mark(t.result(&hash, 2000, "success", false, true), 11);
    assert_eq!(t.state, Stage::Sent);
    assert!(!t.active);
    assert_eq!(t.result(&hash, 2000, "failed", false, false), Stage::Sent);
}

#[test]
fn external_spending_is_explicit() {
    let mut link = sample();
    link.destination = EXTERNAL.into();
    link.validate(&wallets()[..1], None).unwrap();
    for invalid in ["", "other-owner", "EXTERNAL", "a"] {
        link.destination = invalid.into();
        assert!(link.validate(&wallets(), None).is_err());
    }
}

#[test]
fn nested_forwarding_markers_are_never_queued() {
    let hash = "b".repeat(64);
    let mut event = json!({"walletId":"a","paymentHash":hash,"amount":2000,"status":"success","pending":false,
       "payment":{"wallet_id":"a","payment_hash":hash,"amount":2000,"status":"success"}});
    assert!(incoming(&event).is_some());
    for tag in ["autoforward", "scrubbed", "scrub"] {
        event["payment"]["extra"] = json!({"tag":tag});
        assert!(incoming(&event).is_none());
        event["payment"]["extra"] = json!({"extension":tag});
        assert!(incoming(&event).is_none());
    }
}
