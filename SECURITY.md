# Security Policy

## Non-Custodial Guarantee

INKMAXXING is strictly non-custodial:

- **Zero server-side private keys:** No private keys, mnemonics, or custodial wallets are ever generated, transmitted, or stored by this application or its database.
- **100% client-side signing:** Every state-changing transaction (`InkGM.gm()`, `ERC20.approve()`, `TydroPool.supply()`, `TydroPool.withdraw()`, `WETH.deposit()`, `WETH.withdraw()`, `MerklDistributor.claim()`) is constructed transparently and signed directly in the user's own wallet on Ink Mainnet (`57073`).
- **0% platform fee:** INKMAXXING charges zero swap or execution fees.
- **Read-only alerts:** Optional Telegram alerts are strictly read-only and never request keys or signing permissions.

## Reporting a Vulnerability

Please open a private security advisory via GitHub Security Advisories on `inkmaxxing/inkmaxxing` with reproduction steps and affected file paths. Do not post exploitable vulnerabilities in public issues.
