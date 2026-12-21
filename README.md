# Auto Forward

Rust WASM migration of **[LNbits Scrub by arcbtc, talvasconcelos and dni](https://github.com/lnbits/scrub/tree/aa22fcb1bb023e8476ed333798ede3d0e0676a50)**.

**Unreleased development build.** Use only an isolated FakeWallet instance with synthetic payments. No release or registry entry is available.

## Choose a destination

Requires [LNbits dev 65ac92cb](https://github.com/lnbits/lnbits/commit/65ac92cb83845e841560c122f2f4f53720c8f9ae) or later with background self-payment rejection. Earlier development commits may report the same numeric version without the protection. Use a fresh installation. Python records stay separate.

- **Owned wallet** — enter a Lightning address or LNURL-pay code and choose the receiving wallet. The invoice must be pending in that wallet. Leave the spending grant restricted to your wallets.
- **External payments allowed** — select this option explicitly, verify the address or LNURL and approve external spending for the source wallet. This allows payments outside your account, including to other users. A link with an empty destination never opts in. Keep a conservative per-payment limit.
- **Avoid circular rules.** Core blocks direct background payments to the same wallet. Auto Forward records each outgoing invoice hash before dispatch and suppresses matching incoming events across accounts on this instance. A different forwarding service or another LNbits server issuing fresh invoices can break that chain of evidence. Never point two such services at each other.

![Forwarding rules on desktop](docs/rules.png)

![New Scrub dialog on mobile](docs/form.png)

## Behavior

- Create, list, edit or remove one Scrub link per owned Lightning wallet. Each link has a description and a Lightning address or LNURL-pay code. Choose the destination policy when saving the rule.
- Confirm the separate wallet watch and background-payment prompts in LNbits. Set a per-payment cap appropriate to the wallet.
- A successful incoming payment enters a private queue. Every minute the scheduled job processes up to four entries. Changing the rule cancels unsent work for its old destination. Deleting a rule leaves earlier payment attempts available for reconciliation.
- Forwarding uses whole sats rounded down. The payment cannot exceed either the receipt or the available balance after the wallet reserve and estimated service fee. Core applies its actual policy before paying. A configured percentage can overestimate the fee if the server has no fee wallet. Any remainder stays in the source wallet.
- The scheduler fetches a BOLT11 invoice using the core LNURL client. Core validates the destination, URL, limits and requested amount. The component verifies the hash, expiry and amount. Owned-wallet rules require a matching pending incoming invoice before the spend. Incoming receipts are bound to their signed invoice and trusted wallet-watch event. A reserved outgoing hash suppresses forwarding loops even if the second wallet is watched.
- Open **Transfers** to inspect status. A failed quote or permission check shows as unavailable. An unverified destination means no spend was initiated. A payment with a lost reply stays reserved until matched to a payment receipt. If reconciliation cannot establish its outcome, inspect the wallet history. The component never automatically sends a second payment for a receipt.

### Installation on a disposable instance

Build the ZIP as shown below. The automated test sets up an isolated local discovery fixture for the real LNbits extension manager, verifies the archive, approves the permissions and activates the extension. For manual development, use a fresh FakeWallet instance and its WASM extension manager with this development archive. Enable Auto Forward, then visit `/ext/autoforward`. Supply a test LNURL-pay endpoint that issues invoices in the selected receiving wallet. The automated test supplies that endpoint locally.

### Permissions

| Permission | Purpose |
| --- | --- |
| `ext.storage.read`, `ext.storage.write`, `ext.storage.transaction` | Save owner rules, receipt states and hash reservations atomically. |
| `ext.storage.read_public` | Check only a Boolean reservation marker by hash across wallet owners. No public route exposes this table. |
| `wallet.list`, `wallet.balance.read` | Choose owned Lightning wallets and apply their available balance and fee reserve. |
| `wallet.payments.watch` | Receive trusted paid-invoice events for the granted wallet. |
| `wallet.payments.read` | Verify a pending local invoice and reconcile an interrupted payment by direction, tag, hash, amount and memo. |
| `wallet.payments.refresh` | Refresh a known outgoing payment by checking ID. |
| `wallet.pay_invoice_background` | Fetch the LNURL invoice and pay with explicit per-wallet permission. |
| `utils.basic` | Verify BOLT11 amount, payment hash and expiry. |
| `scheduler.user` | Run an owner-scoped forwarding and recovery job every minute. |

### API

All methods use LNbits account authentication through the parent bridge or an account bearer token. No wallet keys or payment requests are returned to the frontend. The Python project has no public payment routes. Its unused model helper points at an unregistered route.

| Method under `/api/v1/ext/autoforward` | Operation |
| --- | --- |
| `GET /wallets` | List owned Lightning wallets. |
| `GET /links` | List by `wallet` or `all_wallets=true`. Pages hold up to 100 records. Use `offset` to continue. |
| `GET /links/{link_id}` | Retrieve an owned rule. |
| `POST /links` | Supply `wallet`, `description`, `payoraddress` and `destination` set to a distinct receiving wallet ID or the literal `external`. |
| `PUT /links/{link_id}` | Update a rule without changing the source wallet. |
| `DELETE /links/{link_id}` | Delete the rule. Revoke wallet grants separately in LNbits. |
| `GET /activity` | List recent transfer states and whole-sat amounts, paged with `offset`. |

### Visual comparison

Playwright compares the original table and new link dialog on 1440 × 960 and 390 × 844 screens in both themes. The original renders five rows per page despite a script default of ten. This build follows the rendered result. The host frame bounds the dialog and leaves the parent controls accessible. Transfers adds an expandable status panel. Selecting the source wallet reveals a destination policy selector and a warning for external payments. Wallet grant confirmations use the LNbits parent dialogs.

### Recovery

The scheduler claims each receipt once, verifies that its rule has not changed and reserves the invoice hash in the same transaction that marks the transfer as attempting. No network request runs inside a storage transaction. See the [core payment policy](https://github.com/lnbits/lnbits/blob/65ac92cb83845e841560c122f2f4f53720c8f9ae/lnbits/core/wasm_ext/api/background_payments.py).

A lost response with no checking ID is reconciled against outgoing payments tagged `autoforward`. History lookups stop after four pages of 100 matching rows. Deep lookups can defer later queue entries to the next tick to respect the host limit of 20 wallet calls. Missing or inconsistent evidence leaves the transfer for manual review. Check **Transfers** and the source wallet history before acting. A failed or uncertain payment never causes another automatic spend for that receipt.

On core [#4469](https://github.com/lnbits/lnbits/pull/4469) the wallet-watch event has the incoming payment hash, but a local transfer does not copy the sender's tag onto the invoice. The sender writes a Boolean reservation keyed by that hash in the same transaction as the attempt. The receiver can read that single marker even when it has a different owner. No API route exposes it. History and refresh calls are owner-scoped and provide no link to a new invoice issued by an unrelated forwarder. Keep all routes through other services and servers acyclic.

### Build and tests

Use Rust 1.96.1, Node 24, Python 3.12 and uv, a clean checkout of the exact core SHA above without production settings, and the [registry validator at f8fc89e](https://github.com/lnbits/lnbits-extensions-wasm/tree/f8fc89e69dd1ee6c6a90f42f33405ddf7cf25687).

```sh
export LNBITS_CORE_PATH=/absolute/path/to/lnbits
export LNBITS_REGISTRY_PATH=/absolute/path/to/lnbits-extensions-wasm
export RUSTUP_TOOLCHAIN=1.96.1
rustup toolchain install 1.96.1 --profile minimal --component rustfmt,clippy --target wasm32-wasip2
(cd "$LNBITS_CORE_PATH" && uv sync --locked && npm ci && npx playwright install chromium)
npm ci --ignore-scripts
make check
make package PYTHON="$LNBITS_CORE_PATH/.venv/bin/python"
make test-integration PYTHON="$LNBITS_CORE_PATH/.venv/bin/python"
```

- `make check` runs formatting, native and WASM Clippy with warnings denied, locked Rust tests for wallet ownership, destination syntax, rounding, event direction, settlement and duplicate handling, and Node tests for the spending prompts.
- `make package` builds the Vue UI and WASM and checks the runtime ZIP with the registry validator. `dist/SHA256SUMS` identifies that archive.
- `make test-integration` runs the full installer, wallet grants, FakeWallet payments, scheduled execution, failure and replay tests plus Playwright on desktop and mobile in both themes. Set `SCRUB_SOURCE` to a clean local clone containing the pinned original revision to compare both extensions. Set `SCRUB_TEST_PORT` to override port 18116.
- Release only after external forwarding and direction checks work on a supported host. Recheck all tests and screenshots, verify Actions on main, then tag the verified commit `v0.1.0`. The tag workflow should pass its verified ZIP and checksum file to the release job. Compare both unauthenticated public downloads with that artifact. Hold registry inclusion until compatibility is verified against a released revision.

The Scrub license and contributor credits are retained. The WASM bridge and development tooling follow LNbits DNS Shop, Nostr Tipbot and Sat Pool. See `THIRD_PARTY_LICENSE`.
