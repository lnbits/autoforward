"""Reproducibly package the runtime and verify it using the registry validator."""

from hashlib import sha256
import json
import os
from pathlib import Path
import sys
import tomllib
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

config = json.loads(Path("config.json").read_text())
package = tomllib.loads(Path("Cargo.toml").read_text())["package"]
name, version = package["name"], package["version"]
tag = f"v{version}"
if os.getenv("GITHUB_REF_TYPE") == "tag" and tag != os.environ["GITHUB_REF_NAME"]:
    raise ValueError("Tag and package versions differ")
dist = Path("dist")
dist.mkdir(exist_ok=True)
path = dist / f"{name}-{version}.zip"
files = [
    Path("config.json"),
    Path("LICENSE"),
    Path("THIRD_PARTY_LICENSE"),
    Path(config["wasm"]["module"]),
    Path(config["wasm"]["wit"]),
]
component = Path(config["wasm"]["module"]).read_bytes()
for root in (
    Path.home(),
    Path.cwd(),
    Path(os.getenv("CARGO_HOME", Path.home() / ".cargo")),
):
    ident = str(root.resolve())
    if len(ident) > 1 and ident.encode() in component:
        raise ValueError("Local path embedded in component")
if config.get("openapi"):
    files.append(Path(config["openapi"]))
for folder, suffixes in {
    "storage": {".json"},
    "ui": {".html"},
    "static": {
        ".js",
        ".css",
        ".woff",
        ".woff2",
        ".png",
        ".jpg",
        ".jpeg",
        ".gif",
        ".ico",
        ".webp",
        ".ogg",
    },
}.items():
    files.extend(f for f in Path(folder).rglob("*") if f.suffix in suffixes)
with ZipFile(path, "w") as archive:
    for f in sorted(set(files)):
        if f.is_symlink() or not f.resolve().is_relative_to(Path.cwd()):
            raise ValueError(f"Unsafe runtime file {f}")
        info = ZipInfo(f"{name}/{f.as_posix()}")
        info.external_attr = 0o100644 << 16
        archive.writestr(info, f.read_bytes(), compress_type=ZIP_DEFLATED)
sys.path.insert(0, os.environ["LNBITS_REGISTRY_PATH"])
from update_version import validate_wasm_archive_layout, validate_wasm_config

with ZipFile(path) as archive:
    root, manifest = validate_wasm_archive_layout(archive)
    validate_wasm_config(
        name, tag, version, archive, root, json.loads(archive.read(manifest))
    )
    if archive.testzip() or any(
        f"{root}/{r['entrypoint']}" not in archive.namelist()
        for r in config["ui_routes"]
    ):
        raise ValueError("Corrupt or incomplete runtime archive")
digest = sha256(path.read_bytes()).hexdigest()
(dist / "SHA256SUMS").write_text(f"{digest}  {path.name}\n")
print(path, digest)
