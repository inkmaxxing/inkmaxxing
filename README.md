<div align="center">
  <img src="public/logo.png" alt="INKMAXXING" width="112" />

  # INKMAXXING

  **Non-custodial airdrop maximizer for Ink Mainnet (`57073`).**

  Connect your EVM wallet via EIP-6963, run verified daily routines, and track your Maxxing Tier on `/progress`.
  Keys never leave your wallet. **0% platform fee.** Everything signs on Ink Mainnet (`57073`).

  [![Ink Mainnet 57073](https://img.shields.io/badge/Ink%20Mainnet-57073-C4A8F5?style=for-the-badge)](https://explorer.inkonchain.com)
  [![Custody](https://img.shields.io/badge/Custody-100%25%20Client--Side-111019?style=for-the-badge)](#security--non-custodial-architecture)
  [![Platform Fee](https://img.shields.io/badge/Platform%20Fee-0%25-3DF57B?style=for-the-badge)](#why-non-custodial)
  [![License](https://img.shields.io/badge/License-MIT-A486EE?style=for-the-badge)](LICENSE)

  [**Live App**](https://inkmaxxing.fun) · [**Daily Routine**](https://inkmaxxing.fun/routine) · [**Progress Tiers**](https://inkmaxxing.fun/progress) · [**X / Twitter**](https://x.com/ink_maxxing) · [**Live Proof Manifest**](https://inkmaxxing.fun/api/proof.json)
</div>

---

## What INKMAXXING Does

INKMAXXING is a **non-custodial execution console and connected-wallet activity tracker** built natively on **Ink Mainnet (`57073`)** — Kraken's OP Stack L2. Instead of handing private keys and minimum deposits to opaque custodial bots, users sign every transaction directly in their own wallet with live on-chain rate telemetry, pre-sign Health Factor previews, and instant Tydro Supply & Withdraw control.

### How to Maxx (3 Steps)
1. **Connect wallet** on Ink Mainnet (`57073`) via EIP-6963 (MetaMask, Rabby, Coinbase Wallet, Rainbow).
2. **Run Daily Routine (`/routine`)**: InkGM -> Tydro Supply & Withdraw (live Supply/Borrow APYs + Health Factor preview) -> direct Merkl claims -> WETH wrap / Ink swap diversity.
3. **Track Maxxing Tier (`/progress`)**: Inspect verified on-chain activity density across **Tiers 0-4** with clickable Blockscout proofs and concrete next actions.

---

## Why Non-Custodial

> **Custodial bots = rug risk. Your keys never leave your wallet with INKMAXXING.**

| Dimension | INKMAXXING (Non-Custodial) | Custodial farm bots |
| :--- | :--- | :--- |
| **Key custody** | 100% client-side (your wallet) | Server hot keys -> drain / rug risk |
| **Fees** | 0% platform fee | Extra swap & execution skims |
| **Minimum deposit** | No minimum — any wallet size works | Minimum deposit required to activate |
| **Transparency** | Live RPC + explorer proofs | Opaque dashboards |
| **Claims** | Direct Merkl calls | Relays / delays / fee splits |
| **Safety** | Health-factor checks before sign | Blind loops / liquidation risk |

---

## Architecture

```mermaid
flowchart LR
  U[User EVM Wallet<br/>EIP-6963 Multi-Provider] -->|Client-Signed TXs · 0% Fee| INK[(Ink Mainnet 57073)]
  INK --> GM[InkGM<br/>0x9F50...2d3F]
  INK --> TY[Tydro Pool & DataProvider<br/>0x2816...FEbA]
  INK --> MK[Merkl Distributor<br/>0x3Ef3...d9Ae]
  APP[INKMAXXING Next.js App] -->|Multicall3 Read-Only RPC| INK
  APP -->|Live Campaigns & Proofs| MAPI[Merkl API v4]
  APP -->|Optional Watchlist & Snapshots| DB[(Neon Postgres + Drizzle)]
```

---

## Maxxing Tiers (`/progress`)

| Tier | Name | Activity Density Signal |
| :--- | :--- | :--- |
| **Tier 0** | **Not Maxxing** | Minimal or no verified Ink footprint |
| **Tier 1** | **Lite Maxxing** | Basic cadence started (first InkGM or early Ink activity) |
| **Tier 2** | **Mid Maxxing** | Consistent routines + early Tydro or Merkl participation |
| **Tier 3** | **Super Maxxing** | Multi-leg routine (InkGM + Tydro + Merkl/boosts) with sustained cadence |
| **Tier 4** | **Ultra Maxxing** | High density — deep Tydro collateral (incl. boosts like `kBTC`), strong continuity, repeated verified routines |

*Tiers reflect activity tracked by INKMAXXING. Not official Ink Foundation eligibility.*

---

## Verified Ink Mainnet (`57073`) Contract Registry

| Contract / Asset | Address | Role |
| :--- | :--- | :--- |
| **Tydro Pool** | [`0x2816cf15F6d2A220E789aA011D5EE4eB6c47FEbA`](https://explorer.inkonchain.com/address/0x2816cf15F6d2A220E789aA011D5EE4eB6c47FEbA) | Supply, withdraw, `getUserAccountData` |
| **Tydro PoolDataProvider** | [`0x96086C25d13943C80Ff9a19791a40Df6aFC08328`](https://explorer.inkonchain.com/address/0x96086C25d13943C80Ff9a19791a40Df6aFC08328) | Live reserve Supply/Borrow APY & user reserve balances |
| **Tydro PriceOracle** | [`0x4758213271BFdC72224A7a8742dC865fC97756e1`](https://explorer.inkonchain.com/address/0x4758213271BFdC72224A7a8742dC865fC97756e1) | Live 8-decimal USD reserve pricing |
| **InkGM** | [`0x9F500d075118272B3564ac6Ef2c70a9067Fd2d3F`](https://explorer.inkonchain.com/address/0x9F500d075118272B3564ac6Ef2c70a9067Fd2d3F) | 0 ETH protocol-fee daily check-in (`gm()` / `lastGM(address)`) |
| **Merkl Distributor** | [`0x3Ef3D8bA38EBe18DB133cEc108f4D14CE00Dd9Ae`](https://explorer.inkonchain.com/address/0x3Ef3D8bA38EBe18DB133cEc108f4D14CE00Dd9Ae) | Direct non-custodial reward claiming |
| **TydroInkPoints (`PRETGE`)** | [`0x40aBd730Cc9dA34a8EE9823fEaBDBa35E50c4ac7`](https://explorer.inkonchain.com/address/0x40aBd730Cc9dA34a8EE9823fEaBDBa35E50c4ac7) | Live Merkl v4 points tracking |
| **WETH** | [`0x4200000000000000000000000000000000000006`](https://explorer.inkonchain.com/address/0x42000000000000000000000000000006) | Native ETH wrap / unwrap |
| **kBTC** | [`0x73E0C0d45E048D25Fc26Fa3159b0aA04BfA4Db98`](https://explorer.inkonchain.com/address/0x73E0C0d45E048D25Fc26Fa3159b0aA04BfA4Db98) | 8-decimal Kraken BTC reserve |
| **USDC** | [`0x2D270e6886d130D724215A266106e6832161EAEd`](https://explorer.inkonchain.com/address/0x2D270e6886d130D724215A266106e6832161EAEd) | 6-decimal USDC reserve |
| **USDt0** | [`0x0200C29006150606B650577BBE7B6248F58470c1`](https://explorer.inkonchain.com/address/0x0200C29006150606B650577BBE7B6248F58470c1) | 6-decimal USDT0 reserve |
| **USDG** | [`0xe343167631d89B6Ffc58B88d6b7fB0228795491D`](https://explorer.inkonchain.com/address/0xe343167631d89B6Ffc58B88d6b7fB0228795491D) | 6-decimal USDG reserve |

---

## Local Quickstart

```bash
git clone https://github.com/inkmaxxing/inkmaxxing.git
cd inkmaxxing
cp .env.example .env.local
pnpm install
pnpm dev
```

Core live Ink `57073` RPC telemetry, `/routine`, `/progress`, and `/api/merkl/opportunities` run out of the box with zero API keys required. Setting `DATABASE_URL` (Neon Postgres) activates `/watchlist` persistence and snapshot history (`pnpm run db:push`).

## Security & Non-Custodial Architecture

See [`SECURITY.md`](SECURITY.md) for the full non-custodial security model. INKMAXXING never generates, requests, transmits, or stores private keys or seed phrases on any server.

## License

[MIT](LICENSE)
