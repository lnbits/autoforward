use crate::{
    Result, host,
    model::{Link, Transfer},
};
use serde_json::{Value, json};

pub fn list_wallets(_: Value) -> Result {
    Ok(json!(host::wallets()))
}
pub fn links(input: Value) -> Result {
    let filters = if input["all_wallets"] == "true" {
        json!({})
    } else if let Some(wallet) = input["wallet"].as_str() {
        json!({"wallet":wallet})
    } else {
        json!({})
    };
    let rows: Vec<Link> = host::page("links", filters, "id", 100, offset(&input)?, None)?;
    Ok(Value::Array(rows.iter().map(Link::view).collect()))
}
pub fn activity(input: Value) -> Result {
    let rows: Vec<Transfer> = host::page(
        "transfers",
        json!({}),
        "checked",
        100,
        offset(&input)?,
        None,
    )?;
    Ok(Value::Array(rows.iter().map(Transfer::view).collect()))
}
pub fn get_link(input: Value) -> Result {
    let link: Link = host::get("links", key(&input)?)?;
    Ok(link.view())
}
pub fn create_link(input: Value) -> Result {
    save(input, None)
}
pub fn update_link(input: Value) -> Result {
    let prior: Link = host::get("links", key(&input)?)?;
    save(input, Some(prior))
}
pub fn delete_link(input: Value) -> Result {
    let id = key(&input)?;
    host::transaction(|tx| {
        let _: Link = host::get_in("links", id, Some(tx))?;
        host::remove("links", id, tx)?;
        Ok(Value::Null)
    })
}
fn save(input: Value, prior: Option<Link>) -> Result {
    let field = |key: &str| input[key].as_str().unwrap_or("").trim().to_owned();
    let link = Link {
        id: prior
            .as_ref()
            .map_or_else(|| host::id("scrub"), |l| l.id.clone()),
        description: field("description"),
        wallet: field("wallet"),
        payoraddress: field("payoraddress"),
        destination: field("destination"),
        revision: host::id("rule"),
    };
    link.validate(&host::wallets(), prior.as_ref())?;
    host::ensure_job()?;
    host::transaction(|tx| {
        let rows: Vec<Link> =
            host::page("links", json!({"wallet":link.wallet}), "id", 1, 0, Some(tx))?;
        if prior.as_ref().map(|p| &p.revision) != rows.first().map(|l| &l.revision) {
            return Err("Wallet is already being Scrubbed");
        }
        host::set_in("links", &link, Some(tx))?;
        Ok(link.view())
    })
}
fn key(input: &Value) -> Result<&str> {
    input["link_id"]
        .as_str()
        .filter(|s| s.starts_with("scrub_") && s.len() < 64)
        .ok_or("Record not found.")
}
fn offset(input: &Value) -> Result<u32> {
    input.get("offset").map_or(Ok(0), |n| {
        n.as_str()
            .and_then(|s| s.parse().ok())
            .ok_or("Invalid offset.")
    })
}
