# Auto Forward 0.1.0 development draft

External Lightning addresses and LNURLs require explicit selection and a per-wallet spending grant. Keep rules restricted to an owned wallet where possible. Same-instance forwarding loops are suppressed by invoice hash. Avoid circular routes through other services and servers.

This Rust WASM migration of [LNbits Scrub](https://github.com/lnbits/scrub/tree/aa22fcb1bb023e8476ed333798ede3d0e0676a50) includes per-wallet rules, wallet-watch grants, scheduled forwarding, fee reserves and recovery for interrupted payments. It requires [LNbits dev 65ac92cb83845e841560c122f2f4f53720c8f9ae](https://github.com/lnbits/lnbits/commit/65ac92cb83845e841560c122f2f4f53720c8f9ae). Earlier builds with the same version string may lack the required self-payment check.
