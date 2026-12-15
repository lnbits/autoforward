# Auto Forward

Rust WASM migration of **[LNbits Scrub by arcbtc, talvasconcelos and dni](https://github.com/lnbits/scrub/tree/aa22fcb1bb023e8476ed333798ede3d0e0676a50)**.

**Unreleased development build.** Use only an isolated FakeWallet instance with synthetic payments. No release or registry entry is available.

## Missing features

- **Forwarding to arbitrary Lightning addresses and LNURL-pay destinations is disabled.** The pinned host cannot reliably rule out self-payment. A missing invoice lookup stops execution, and a successful lookup omits payment direction. Allowing external payments in the wallet grant does not resolve either issue.
- **Uncertain payments may need manual review.** Auto Forward can recover a known internal payment after a lost reply. If it cannot confirm the outcome, the receipt stays reserved. Check **Transfers** and the source wallet history before taking further action.

To try the tested flow, select two distinct Lightning wallets you own on the same instance. Use a test Lightning address or LNURL-pay endpoint that issues invoices in the second wallet. Keep the grant set to own wallets only. The scheduler checks the pending invoice there before spending. The [integration test](dev/host.py) supplies this setup and exercises self-payment rejection, replay and loop prevention.

Requires [LNbits dev e3a66e8035a8708cae1614312dadfe57cd26d21e](https://github.com/lnbits/lnbits/commit/e3a66e8035a8708cae1614312dadfe57cd26d21e). The checkout reports 1.7.1, but released 1.7.1 lacks storage transactions and payment refresh. Fresh installations only. Existing Python records stay separate.

![Forwarding rules on desktop](docs/rules.png)

![New Scrub dialog on mobile](docs/form.png)

## Behavior

- Create, list, edit or remove one Scrub link per owned Lightning wallet. Each link has a description and a Lightning address or LNURL-pay code. The additional receiving wallet selection enables the local safety check.
- Confirm the separate wallet watch and background-payment prompts in LNbits. Keep the default policy of own wallets only. Set a per-payment cap appropriate to the wallet.
- A successful incoming payment enters a private queue. Every minute the scheduled job processes up to four entries. Changing the rule cancels unsent work for its old destination. Deleting a rule leaves earlier payment attempts available for reconciliation.
- Forwarding uses whole sats rounded down. With a float the wallet pays the entire whole-sat part. When the receipt accounts for all available funds, the component subtracts the wallet reserve and configured service fee. A percentage with no configured fee wallet cannot be distinguished from an active fee in the published settings. Core applies its actual policy before paying. Any remainder stays in the source wallet.
- The scheduler fetches a BOLT11 invoice using the core LNURL client. Core validates the destination, URL, limits and requested amount. The component verifies the hash, expiry and amount. It checks for a pending match in the selected receiving wallet before the spend. Incoming receipts are bound to their signed invoice and trusted wallet-watch event. A reserved outgoing hash suppresses forwarding loops even if the second wallet is watched.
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
| `wallet.payments.refresh` | Check a candidate destination and reconcile a known payment in the wallet. |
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
| `POST /links` | Supply `wallet`, `description`, `payoraddress` and the distinct receiving wallet ID in `destination`. |
| `PUT /links/{link_id}` | Update a rule without changing the source wallet. |
| `DELETE /links/{link_id}` | Delete the rule. Revoke wallet grants separately in LNbits. |
| `GET /activity` | List recent transfer states and whole-sat amounts, paged with `offset`. |

### Visual comparison

Playwright compares the original table and new link dialog on 1440 × 960 and 390 × 844 screens in both themes. The original renders five rows per page despite a script default of ten. This build follows the rendered result. The host frame bounds the dialog and leaves the parent controls accessible. Transfers adds an expandable status panel. Selecting the source wallet reveals a second wallet selector and an explanation of the same-account restriction. Wallet grant confirmations use the LNbits parent dialogs.

### Host limitation

The original Python callback checks the pending invoice's wallet by hash before paying. On the pinned revision `wallet.pay_lnurl(fetch_only=true)` returns a BOLT11 without a destination-wallet identity. Both background destination policies can authorize a self-payment. `wallet.invoice_status` requires an immutable source binding to this extension. LNURL invoices come from another service. The invoice-paid callback lacks the user ID needed by `wallet.refresh_payment`. A user schedule has the ID, but the lookup loses the payment direction and a missing hash traps the invocation.

Reproduce with `make test-integration`. The final test omits the receiving wallet and checks self, other-wallet and separate FakeWallet invoices. The first is blocked as self-payment. Each of the others produces `Payment was not found in this wallet.` and leaves an unverified, unsent receipt. The host cannot turn a missing hash into a safe negative result for the guest. The current restricted local flow is not sufficient for general LNURL-pay forwarding.

Relevant pinned code includes [host payment methods](https://github.com/lnbits/lnbits/blob/e3a66e8035a8708cae1614312dadfe57cd26d21e/lnbits/core/wasm_ext/api/host.py#L854), [background wallet checks](https://github.com/lnbits/lnbits/blob/e3a66e8035a8708cae1614312dadfe57cd26d21e/lnbits/core/wasm_ext/api/background_payments.py), [host import exception handling](https://github.com/lnbits/lnbits/blob/e3a66e8035a8708cae1614312dadfe57cd26d21e/lnbits/core/wasm_ext/wasm/host.py#L59) and [refresh tests](https://github.com/lnbits/lnbits/blob/e3a66e8035a8708cae1614312dadfe57cd26d21e/tests/unit/test_wasm_extension_payment_refresh.py).

The smallest proposed change is an enforceable reject-self option on background invoice payment. A non-throwing wallet-scoped lookup with explicit direction and a missing result would also allow reliable preflight and reconciliation. Comparing Lightning node keys cannot distinguish wallets sharing the same node.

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

- `make check` runs formatting, native and WASM Clippy with warnings denied and the locked Rust tests for wallet ownership, destination syntax, rounding, event direction, settlement and duplicate handling.
- `make package` builds the Vue UI and WASM and checks the runtime ZIP with the registry validator. `dist/SHA256SUMS` identifies that archive.
- `make test-integration` runs the full installer, wallet grants, FakeWallet payments, scheduled execution, failure and replay tests plus Playwright on desktop and mobile in both themes. Set `SCRUB_SOURCE` to a clean local clone containing the pinned original revision to compare both extensions. Set `SCRUB_TEST_PORT` to override port 18116.
- Release only after external forwarding and direction checks work on a supported host. Recheck all tests and screenshots, verify Actions on main, then tag the verified commit `v0.1.0`. The tag workflow should pass its verified ZIP and checksum file to the release job. Compare both unauthenticated public downloads with that artifact. Hold registry inclusion until compatibility is verified against a released revision.

The Scrub license and contributor credits are retained. The WASM bridge and development tooling follow LNbits DNS Shop, Nostr Tipbot and Sat Pool. See `THIRD_PARTY_LICENSE`.
