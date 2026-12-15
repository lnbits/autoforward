# Auto Forward 0.1.0 development draft

**Blocked. Do not tag or publish.** Preflight cannot currently verify arbitrary external destinations. This working copy is for synthetic payments in disposable test instances.

This Rust WASM migration of [LNbits Scrub](https://github.com/lnbits/scrub/tree/aa22fcb1bb023e8476ed333798ede3d0e0676a50) includes per-wallet rules, wallet-watch grants, scheduled forwarding, fee reserves and recovery for known local payments. It requires [LNbits dev e3a66e8035a8708cae1614312dadfe57cd26d21e](https://github.com/lnbits/lnbits/commit/e3a66e8035a8708cae1614312dadfe57cd26d21e). Released 1.7.1 does not provide the required transaction and payment refresh interfaces.
