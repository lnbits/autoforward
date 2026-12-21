# Auto Forward v0.1.0 development prerelease

Forward incoming Lightning payments with per-wallet rules, scheduled processing, fee reserves and recovery for interrupted payments. External destinations require explicit selection.

Approve storage, public reservation lookups, wallet listing, balances, payment history and refresh, utilities and scheduled jobs. Grant payment watching and background spending separately for each source wallet. Keep conservative limits. Same-instance invoice reservations suppress loops, but routes through other services or servers must be kept acyclic. Use only a disposable FakeWallet instance.

Requires LNbits **1.8.0-rc1** with the development host APIs. Tested on [LNbits dev 1e19454393](https://github.com/lnbits/lnbits/commit/1e19454393f2f3b8479ec2decd1e1ff636c20ea8) with FakeWallet. Earlier builds with the same version may lack required APIs.

Verify `autoforward-0.1.0.zip` against `SHA256SUMS`. Data from the original Python extension [LNbits Scrub](https://github.com/lnbits/scrub/tree/aa22fcb1bb023e8476ed333798ede3d0e0676a50) is not imported.
