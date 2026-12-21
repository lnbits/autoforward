.PHONY: check build frontend package test-integration
CARGO ?= cargo
PYTHON ?= python3
ID = autoforward
check:
	$(CARGO) fmt --check
	$(CARGO) clippy --locked --all-targets -- -D warnings
	$(CARGO) clippy --locked --target wasm32-wasip2 --lib -- -D warnings
	$(CARGO) test --locked
	node --test dev/permissions.test.mjs
frontend:
	npm run build
	node --check static/app.js
build: frontend
	RUSTFLAGS="--remap-path-prefix=$(HOME)=/home/build --remap-path-prefix=$(CURDIR)=/src" $(CARGO) build --locked --release --target wasm32-wasip2
	cp $(or $(CARGO_TARGET_DIR),target)/wasm32-wasip2/release/$(ID).wasm wasm/$(ID).wasm
package: build
	$(PYTHON) dev/package.py
test-integration: package
	$(PYTHON) dev/host.py
