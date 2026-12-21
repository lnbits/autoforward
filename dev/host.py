"""Exercise the actual LNbits extension manager in a disposable FakeWallet server."""

import asyncio
import hashlib
import json
import os
import secrets
import socket
import sys
import tempfile
from pathlib import Path
from zipfile import ZipFile

import httpx
import uvicorn

ROOT = Path(__file__).resolve().parents[1]
CORE = Path(os.environ["LNBITS_CORE_PATH"]).resolve()
CONFIG = json.loads((ROOT / "config.json").read_text())
EXT, VERSION = CONFIG["id"], CONFIG["version"]
ZIP = ROOT / "dist" / f"{EXT}-{VERSION}.zip"
REGISTRY = "https://raw.githubusercontent.com/lnbits/lnbits-extensions-wasm/main/extensions-dev.json"
PUBLISHED = os.getenv("TEST_PUBLISHED") == "1"
SOURCE = REGISTRY if PUBLISHED else "https://fixtures.invalid/extensions-dev.json"


ORIGINAL = os.getenv("SCRUB_SOURCE")
ORIGINAL_MANIFEST = "https://fixtures.invalid/python.json"


def local_artifacts():
    """Only substitute external fixture bytes. The installer checks the digest."""
    from wasmtime import Engine
    from wasmtime.component import Component

    from lnbits.core.models import extensions

    with ZipFile(ZIP) as archive:
        engine = Engine()
        module = Component(engine, archive.read(f"{EXT}/" + CONFIG["wasm"]["module"]))
        exports = module.type.exports(engine)
        for export in CONFIG["wasm"]["exports"]:
            assert export["name"] in exports, export
    archive_url = f"https://fixtures.invalid/{ZIP.name}"
    details_url = "https://fixtures.invalid/config.json"
    release = dict(
        CONFIG,
        archive=archive_url,
        details_link=details_url,
        hash=hashlib.sha256(ZIP.read_bytes()).hexdigest(),
        repo=f"https://github.com/lnbits/{EXT}",
    )

    metadata = {SOURCE: {"extensions": [release]}, details_url: CONFIG}
    archives = {archive_url: ZIP}
    if ORIGINAL:
        import subprocess

        upstream = Path(ORIGINAL)
        rev = "aa22fcb1bb023e8476ed333798ede3d0e0676a50"
        original_zip = Path(os.environ["LNBITS_DATA_FOLDER"]) / "scrub.zip"
        subprocess.run(
            [
                "git",
                "-C",
                str(upstream),
                "archive",
                "--format=zip",
                "--prefix=scrub/",
                "-o",
                str(original_zip),
                rev,
            ],
            check=True,
        )
        with ZipFile(original_zip) as archive:
            original = json.loads(archive.read("scrub/config.json"))
        remote = "https://fixtures.invalid/scrub.zip"
        archives[remote] = original_zip
        metadata[ORIGINAL_MANIFEST] = {
            "extensions": [
                dict(
                    original,
                    id="scrub",
                    repo="https://github.com/lnbits/scrub",
                    archive=remote,
                    hash=hashlib.sha256(original_zip.read_bytes()).hexdigest(),
                )
            ]
        }

    async def fetch(url, error_msg):
        return metadata[url]

    async def download(url, save_path):
        save_path.write_bytes(archives[url].read_bytes())

    extensions.extension_metadata_get = fetch
    extensions.download_url_async = download


async def verify_payments(api):
    from unittest.mock import patch

    import bolt11
    from lnurl import encode

    from lnbits.core.crud.payments import get_standalone_payment
    from lnbits.core.crud.scheduler import get_scheduled_jobs_paginated
    from lnbits.core.crud.wallets import create_wallet, get_wallet
    from lnbits.core.services import lnurl, payments
    from lnbits.core.wasm_ext.storage.crud import storage_count_rows, storage_get_row
    from lnbits.core.wasm_ext.wasm.events import dispatch_wasm_invoice_paid
    from lnbits.core.wasm_ext.wasm.scheduler import dispatch_wasm_schedule
    from lnbits.helpers import sha256s

    owner = (await api.get("/api/v1/auth")).raise_for_status().json()
    owner_id = sha256s(owner["id"])
    jobs = await get_scheduled_jobs_paginated("extension:autoforward", owner["id"])
    assert len(jobs.data) == 1 and jobs.data[0].handler == "recover"
    root = "/api/v1/ext/autoforward/"
    grants = "/api/v1/extension/autoforward/permissions/"
    link = (await api.get(root + "links")).raise_for_status().json()[0]
    source, target = link["wallet"], link["destination"]
    payer = await create_wallet(user_id=owner["id"], wallet_name="Payer")
    (
        await api.put("/users/api/v1/balance", json={"id": payer.id, "amount": 50000})
    ).raise_for_status()
    rule = root + "links/" + link["id"]
    metadata = '[["text/plain","Forward to savings"]]'
    quotes, paid = [], []
    mode = "receive"

    async def transport(url, *, params=None, **kwargs):
        # Mock only the LNURL transport. Core still validates limits and the signed invoice.
        req = httpx.URL(url)
        assert req.scheme == "https" and req.host == "example.org"
        if req.path != "/pay":
            return {
                "tag": "payRequest",
                "callback": "https://example.org/pay",
                "minSendable": 1000,
                "maxSendable": 20000000,
                "metadata": metadata,
            }
        assert params["amount"] % 1000 == 0
        amount = params["amount"] // 1000
        if mode in {"external", "external_lost"}:
            from lnbits.wallets.fake import FakeWallet

            # Register only with the isolated funding backend, not LNbits.
            # A second FakeWallet object would not know this payment secret.
            backend = payments.get_funding_source()
            assert isinstance(backend, FakeWallet)
            quote = await backend.create_invoice(
                amount=amount, unhashed_description=metadata.encode()
            )
            assert quote.ok and quote.payment_request
            assert not await get_standalone_payment(quote.checking_id)
            return {"pr": quote.payment_request, "routes": []}
        destination = source if mode == "self" else target
        quote = await payments.create_invoice(
            wallet_id=destination,
            amount=amount + (mode == "wrong"),
            memo="Test quote",
            unhashed_description=metadata.encode(),
        )
        quotes.append(quote)
        return {"pr": quote.bolt11, "routes": []}

    real_pay = payments.pay_invoice

    async def send(**kwargs):
        if kwargs.get("tag") == EXT:
            # A second database connection must see both writes before dispatch.
            digest = bolt11.decode(kwargs["payment_request"]).payment_hash
            marker = await storage_get_row(EXT, "outbound", digest, owner_id)
            assert marker and marker["reserved"]
            assert (
                await storage_count_rows(
                    EXT,
                    "transfers",
                    {"outgoing": digest, "state": "attempting", "active": True},
                    owner_id=owner_id,
                )
                == 1
            )
        payment = await real_pay(**kwargs)
        if kwargs.get("tag") == EXT:
            paid.append(payment)
            if mode in {"lost", "external_lost"}:
                raise TimeoutError("Synthetic lost reply after settlement")
        return payment

    async def incoming(amount):
        inv = await payments.create_invoice(
            wallet_id=source, amount=amount, memo="Receipt"
        )
        await real_pay(wallet_id=payer.id, payment_request=inv.bolt11)
        payment = await get_standalone_payment(inv.payment_hash, incoming=True)
        assert payment and payment.success
        await asyncio.gather(
            dispatch_wasm_invoice_paid(payment), dispatch_wasm_invoice_paid(payment)
        )
        return payment

    async def status():
        rows = (await api.get(root + "activity")).raise_for_status().json()
        assert all(
            set(r) == {"wallet", "link_id", "state", "sats", "checked"} for r in rows
        )
        return [r["state"] for r in rows]

    async def run():
        await dispatch_wasm_schedule(jobs.data[0])

    async def update(destination=target, addr=link["payoraddress"]):
        (
            await api.put(
                rule, json=dict(link, destination=destination, payoraddress=addr)
            )
        ).raise_for_status()

    async def grant(wallet, max_amount=1000, policy="own_wallets_only"):
        return (
            await api.post(
                grants + "background-payment",
                json=dict(
                    wallet_id=wallet,
                    max_amount=max_amount,
                    destination_policy=policy,
                ),
            )
        ).raise_for_status()

    with (
        patch.object(lnurl, "_request_lnurl_json", transport),
        patch.object(payments, "pay_invoice", send),
    ):
        # Watch the receiver too. A reverse forwarding rule must not send this receipt back.
        reverse = dict(
            wallet=target,
            destination=source,
            description="Reverse",
            payoraddress="back@example.org",
        )
        (
            await api.post(
                grants + "wallet-payments-watch", json=dict(wallet_id=target)
            )
        ).raise_for_status()
        await grant(target)
        (await api.post(root + "links", json=reverse)).raise_for_status()

        initial = await incoming(100)
        await asyncio.gather(run(), run())
        await dispatch_wasm_invoice_paid(initial)
        await run()
        assert len(quotes) == len(paid) == 1, (len(quotes), len(paid), await status())
        assert (
            paid[0].amount == -97000
            and paid[0].success
            and paid[0].extra["background_payment"]
        )
        assert paid[0].wallet_id == source and paid[0].tag == EXT
        assert (await get_wallet(source)).balance_msat == 3000
        assert (await get_wallet(target)).balance_msat == 97000
        assert (await status()) == ["sent"]
        print(
            "Verified watch grants, LN-address, fee reserve, duplicate events, racing jobs and loop prevention."
        )

        await update(addr=encode("https://example.org/link").bech32)
        mode = "lost"
        await incoming(43)
        try:
            await run()
        except TimeoutError:
            pass
        else:
            raise AssertionError("Expected the simulated lost payment response.")
        assert "attempting" in await status()
        await run()
        await run()
        assert len(quotes) == len(paid) == 2
        assert paid[-1].amount == -43000
        assert (await status()).count("sent") == 2
        print(
            "Verified LNURL, float, reserved outgoing hash and lost-response recovery."
        )

        mode = "receive"
        await incoming(15)
        await update()
        await run()
        assert "cancelled" in await status() and len(paid) == 2

        grant_response = await grant(source, 10)
        await incoming(25)
        await run()
        assert "unavailable" in await status() and len(paid) == 2
        grant_id = grant_response.json()["grant"]["id"]
        (await api.delete(grants + "user/" + grant_id)).raise_for_status()
        await incoming(26)
        await run()
        assert (await status()).count("unavailable") == 2 and len(paid) == 2
        await grant(source)
        mode = "wrong"
        await incoming(30)
        await run()
        assert (await status()).count("unavailable") == 3 and len(paid) == 2
        print(
            "Verified edited rule cancellation, per-wallet cap, revocation and invoice mismatch."
        )

        await update(destination="external")
        mode = "self"
        await incoming(34)
        await run()
        assert "self_payment" in await status()
        assert quotes[-1].wallet_id == source
        # Both core destination policies allow fetching a self-invoice.
        await grant(source, policy="external_allowed")
        await incoming(34)
        await run()
        assert (await status()).count("self_payment") == 2 and len(paid) == 2
        assert quotes[-1].wallet_id == source
        settled = await get_standalone_payment(paid[0].payment_hash, incoming=True)
        assert settled and settled.wallet_id == target and settled.tag != EXT
        assert settled.extra.get("tag") != EXT
        print(
            "Verified both policies permit a self quote. Outgoing tags do not propagate to the incoming event."
        )
        # A local user receiving an external-mode transfer may have a reverse
        # rule. The outgoing hash reservation must absorb this event.
        mode = "receive"
        payment = await incoming(35)
        await run()
        assert len(paid) == 3 and paid[-1].success
        received = await get_standalone_payment(paid[-1].payment_hash, incoming=True)
        assert received and received.wallet_id == target
        await dispatch_wasm_invoice_paid(received)
        await dispatch_wasm_invoice_paid(payment)
        await run()
        assert len(paid) == 3 and (await status()).count("sent") == 3

        mode = "external"
        await grant(source)
        await incoming(36)
        await run()
        assert len(paid) == 3 and (await status()).count("unavailable") == 4
        await grant(source, policy="external_allowed")
        # A broader grant never relaxes a link pinned to an owned wallet.
        await update(destination=target)
        await incoming(36)
        await run()
        assert len(paid) == 3 and (await status()).count("unverified") == 1
        for addr in ("receiver@example.org", encode("https://example.org/link").bech32):
            await update(destination="external", addr=addr)
            initial = await incoming(37)
            await asyncio.gather(run(), run())
            await dispatch_wasm_invoice_paid(initial)
            await run()
            assert paid[-1].amount == -37000 and paid[-1].success
            assert paid[-1].wallet_id == source and paid[-1].tag == EXT
            assert paid[-1].extra["background_destination_policy"] == "external_allowed"
        assert len(paid) == 5 and (await status()).count("sent") == 5
        mode = "external_lost"
        initial = await incoming(38)
        try:
            await run()
        except TimeoutError:
            pass
        else:
            raise AssertionError(
                "Expected the simulated external payment response loss."
            )
        assert "attempting" in await status()
        await dispatch_wasm_invoice_paid(initial)
        await run()
        await run()
        assert len(paid) == 6 and (await status()).count("sent") == 6
        print(
            "Verified external Lightning addresses, LNURLs, grants, recovery and replay protection."
        )

        # Component-level checks with an independent storage partition. Invoke
        # the same receiver export with real FakeWallet settlement payloads.
        from lnbits.core.crud.users import get_account_by_username
        from lnbits.core.wasm_ext.wasm.events import _wasm_invoice_paid_payload
        from lnbits.core.wasm_ext.wasm.invoke import invoke_wasm_extension_export

        visitor = await get_account_by_username("visitor")
        guest = await create_wallet(user_id=visitor.id, wallet_name="Guest")
        reverse.update(wallet=guest.id, destination="external")
        result = await invoke_wasm_extension_export(
            EXT, "create-link", reverse, user=visitor
        )
        assert result["status"] == 201

        async def deliver(payment):
            assert payment.success and payment.wallet_id == guest.id
            return await invoke_wasm_extension_export(
                EXT,
                "record-payment",
                _wasm_invoice_paid_payload(payment),
                owner_id=sha256s(visitor.id),
                context="event",
                wallet_id=guest.id,
            )

        mode = "receive"
        target = guest.id
        await incoming(39)
        await run()
        assert len(paid) == 7 and paid[-1].success
        received = await get_standalone_payment(paid[-1].payment_hash, incoming=True)
        assert received.tag != EXT and received.extra.get("tag") != EXT
        assert await deliver(received) == {"queued": False}
        control = await payments.create_invoice(
            wallet_id=target, amount=39, memo="Control"
        )
        await real_pay(wallet_id=payer.id, payment_request=control.bolt11)
        unrelated = await get_standalone_payment(control.payment_hash, incoming=True)
        assert await deliver(unrelated) == {"queued": True}
        assert await deliver(unrelated) == {"queued": False}
        removed = await invoke_wasm_extension_export(
            EXT, "delete-link", {"link_id": result["body"]["id"]}, user=visitor
        )
        assert removed["status"] == 200
        print("Verified cross-owner suppression and independent receipt queuing.")

        # An interrupted dispatch without a stored payment is ambiguous. A
        # second invocation may read history, but must never spend again.
        mode = "external"
        initial = await incoming(40)
        with patch.object(payments, "pay_invoice", side_effect=TimeoutError) as lost:
            try:
                await run()
            except TimeoutError:
                pass
            else:
                raise AssertionError("Expected an interrupted payment.")
            await dispatch_wasm_invoice_paid(initial)
            await run()
            await run()
            lost.assert_awaited_once()
        attempt = await storage_get_row(
            EXT, "transfers", initial.payment_hash, owner_id
        )
        assert attempt["state"] == "attempting" and not attempt["active"]
        assert await storage_get_row(EXT, "outbound", attempt["outgoing"], owner_id)
        print("Verified an unknown outcome stays reserved without a retry.")


async def run_tests(base):
    manager = "/api/v1/extension"
    endpoint = f"{manager}/{EXT}"
    async with httpx.AsyncClient(base_url=base, timeout=90, trust_env=False) as api:
        password = secrets.token_hex(18)
        login = await api.put(
            "/api/v1/auth/first_install",
            json={
                "username": "extension_admin",
                "password": password,
                "password_repeat": password,
                "first_install_token": "",
            },
        )
        token = login.raise_for_status().json()["access_token"]
        api.headers["Authorization"] = f"Bearer {token}"
        releases = (await api.get(endpoint + "/releases")).raise_for_status().json()
        matches = [
            r
            for r in releases
            if r["version"] == VERSION and r["source_repo"] == SOURCE
        ]
        assert len(matches) == 1, releases
        release = matches[0]
        assert release["hash"] == hashlib.sha256(ZIP.read_bytes()).hexdigest()
        assert {p["id"] for p in release["permissions"]} == {
            p["id"] for p in CONFIG["permissions"]
        }
        response = await api.post(
            manager,
            json={
                "ext_id": EXT,
                "archive": release["archive"],
                "source_repo": SOURCE,
                "version": VERSION,
                "permissions": release["permissions"],
            },
        )
        if response.is_error:
            raise RuntimeError(
                f"Install failed ({response.status_code}) {response.text[:400]}"
            )
        for action in ("deactivate", "activate", "enable"):
            result = await api.put(f"{endpoint}/{action}")
            assert result.raise_for_status().json()["success"], action
        print("Verified installation, permissions and reactivation", EXT, flush=True)
        if ORIGINAL:
            original = (
                (await api.get(manager + "/scrub/releases"))
                .raise_for_status()
                .json()[0]
            )
            (
                await api.post(
                    manager,
                    json=dict(
                        ext_id="scrub",
                        source_repo=ORIGINAL_MANIFEST,
                        version=original["version"],
                        archive=original["archive"],
                    ),
                )
            ).raise_for_status()
            (await api.put(manager + "/scrub/enable")).raise_for_status()
        process = await asyncio.create_subprocess_exec(
            "node",
            "dev/test.mjs",
            cwd=ROOT,
            env=dict(
                os.environ,
                LNBITS_CORE_PATH=str(CORE),
                BASE_URL=base,
                ADMIN_TOKEN=token,
            ),
        )
        if await process.wait():
            raise RuntimeError("Integration or Playwright test failed")
        await verify_payments(api)


async def test_server(data):
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", int(os.getenv("SCRUB_TEST_PORT", "18116"))))
        port = sock.getsockname()[1]
        base = f"http://127.0.0.1:{port}"
        os.environ.update(
            HOST="127.0.0.1",
            PORT=str(port),
            LNBITS_BASEURL=base,
            LNBITS_BACKEND_WALLET_CLASS="FakeWallet",
            LNBITS_RESERVE_FEE_MIN="2500",
            LNBITS_RESERVE_FEE_PERCENT="0.5",
            LNBITS_ADMIN_UI="true",
            LNBITS_ALLOW_NEW_ACCOUNTS="true",
            LNBITS_DATA_FOLDER=data,
            LNBITS_DATABASE_URL="",
            LNBITS_EXTENSIONS_PATH=data,
            LNBITS_WASM_EXTENSIONS_PATH=f"{data}/wasm_extensions",
            LNBITS_EXTENSIONS_MANIFESTS=json.dumps(
                [ORIGINAL_MANIFEST] if ORIGINAL else []
            ),
            LNBITS_EXTENSIONS_DEFAULT_INSTALL="[]",
            LNBITS_WASM_EXTENSIONS_MANIFESTS=json.dumps([SOURCE]),
            AUTH_HTTPS_ONLY="false",
            DEBUG="false",
            LNBITS_ENABLE_LOG_TO_FILE="false",
        )
        os.chdir(CORE)
        sys.path.insert(0, str(CORE))
        from lnbits.app import create_app
        from lnbits.settings import settings

        assert Path(settings.lnbits_path).resolve() == CORE / "lnbits"
        assert settings.lnbits_backend_wallet_class == "FakeWallet"
        if not PUBLISHED:
            local_artifacts()
        server = uvicorn.Server(uvicorn.Config(create_app(), log_level="warning"))
        serving = asyncio.create_task(server.serve(sockets=[sock]))
        try:
            async with asyncio.timeout(90):
                while not server.started:
                    if serving.done():
                        raise RuntimeError("Core failed to start")
                    await asyncio.sleep(0.05)
            await run_tests(base)
        finally:
            server.should_exit = True
            await asyncio.wait_for(serving, 15)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as data:
        asyncio.run(test_server(data))
