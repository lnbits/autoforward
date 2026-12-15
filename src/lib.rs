mod api;
mod forward;
mod host;
mod model;

use serde_json::{Value, json};
wit_bindgen::generate!({ path: "wasm/autoforward.wit", world: "autoforward", generate_all });
struct Extension;
type Result<T = Value> = std::result::Result<T, &'static str>;

fn run(input: String, handler: fn(Value) -> Result, status: u16) -> String {
    let res = serde_json::from_str(&input)
        .map_err(|_| "Invalid JSON.")
        .and_then(handler);
    match res {
        Ok(value) if status == 0 => value,
        Ok(body) => json!({"status":status,"body":body,"headers":{"Cache-Control":"no-store"}}),
        Err(message) => json!({"status":match message{
      "Record not found."=>404,
      "Not your pay link."|"Wallet is already being Scrubbed"=>403,
      _=>400,
    },"body":{"detail":message}}),
    }
    .to_string()
}

macro_rules! routes {
 ($($name:ident:$code:literal),*)=>{impl Guest for Extension {
   $(fn $name(input:String)->String {run(input, api::$name, $code)})*
   fn record_payment(input:String)->String {run(input, forward::record_payment,0)}
   fn recover(input:String)->String {run(input, forward::recover,0)}
 }};
}
routes!(list_wallets:200, links:200, get_link:200, create_link:201, update_link:200, delete_link:200, activity:200);
export!(Extension);
#[cfg(test)]
mod tests;
