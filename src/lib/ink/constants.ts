import { type Address, isAddress } from "viem";

export const INK_CHAIN_ID = 57073 as const;
export const INK_NETWORK_NAME = "Ink Mainnet" as const;
export const INK_EXPLORER_URL = "https://explorer.inkonchain.com" as const;
export const INK_PRIMARY_RPC = "https://rpc-gel.inkonchain.com" as const;
export const INK_BACKUP_RPC = "https://rpc-qnd.inkonchain.com" as const;

export const INK_GM_COOLDOWN_SECONDS = 86_400 as const;

export const INKMAXXING_DISCLAIMER =
  "Tiers reflect activity tracked by INKMAXXING. Not official Ink Foundation eligibility." as const;

export const INKMAXXING_SOCIALS = {
  githubUrl: "https://github.com/inkmaxxing/inkmaxxing",
  xUrl: process.env.NEXT_PUBLIC_X_URL?.trim() || "https://x.com/ink_maxxing",
  tokenCa: (process.env.NEXT_PUBLIC_TOKEN_CA ?? "").trim(),
} as const;

export const INK_CONTRACTS = {
  TYDRO_POOL: "0x2816cf15F6d2A220E789aA011D5EE4eB6c47FEbA" as Address,
  TYDRO_ADDRESSES_PROVIDER: "0x4172E6aAEC070ACB31aaCE343A58c93E4C70f44D" as Address,
  TYDRO_POOL_DATA_PROVIDER: "0x96086C25d13943C80Ff9a19791a40Df6aFC08328" as Address,
  TYDRO_PRICE_ORACLE: "0x4758213271BFdC72224A7a8742dC865fC97756e1" as Address,
  INK_GM: "0x9F500d075118272B3564ac6Ef2c70a9067Fd2d3F" as Address,
  MERKL_DISTRIBUTOR: "0x3Ef3D8bA38EBe18DB133cEc108f4D14CE00Dd9Ae" as Address,
  UNISWAP_UNIVERSAL_ROUTER: "0x661E93cca42AfacB172121EF892830cA3b70F08d" as Address,
  TYDRO_INK_POINTS_TOKEN: "0x40aBd730Cc9dA34a8EE9823fEaBDBa35E50c4ac7" as Address,
} as const;

export interface TydroReserveConfig {
  readonly symbol: string;
  readonly decimals: number;
  readonly address: Address;
  readonly isKbtcBoost: boolean;
}

const RAW_TYDRO_RESERVES = [
  { symbol: "WETH", decimals: 18, address: "0x4200000000000000000000000000000000000006" },
  { symbol: "kBTC", decimals: 8, address: "0x73E0C0d45E048D25Fc26Fa3159b0aA04BfA4Db98" },
  { symbol: "USD₮0", decimals: 6, address: "0x0200C29006150606B650577BBE7B6248F58470c1" },
  { symbol: "USDG", decimals: 6, address: "0xe343167631d89B6Ffc58B88d6b7fB0228795491D" },
  { symbol: "GHO", decimals: 18, address: "0xfc421aD3C883Bf9E7C4f42dE845C4e4405799e73" },
  { symbol: "USDC", decimals: 6, address: "0x2D270e6886d130D724215A266106e6832161EAEd" },
  { symbol: "weETH", decimals: 18, address: "0xA3D68b74bF0528fdD07263c60d6488749044914b" },
  { symbol: "wrsETH", decimals: 18, address: "0x9f0a74A92287E323Eb95c1cd9eCdBEb0e397cAe4" },
  { symbol: "ezETH", decimals: 18, address: "0x2416092f143378750bb29b79eD961ab195CcEea5" },
  { symbol: "sUSDe", decimals: 18, address: "0x211Cc4DD073734dA055fbF44a2b4667d5E5fE5d2" },
  { symbol: "USDe", decimals: 18, address: "0x5d3a1Ff2b6BAb83b63cd9AD0787074081a52ef34" },
  { symbol: "SolvBTC", decimals: 18, address: "0xaE4EFbc7736f963982aACb17EFA37fCBAb924cB3" },
  { symbol: "syrupUSDT", decimals: 6, address: "0x8A76fe7fA6da27f85a626c5C53730B38D13603d7" },
  { symbol: "kHYPE", decimals: 18, address: "0xAd09Cd20e513E4d8cB78036F77Ab9AfdE8555929" },
] as const;

export const TYDRO_RESERVES: readonly TydroReserveConfig[] = RAW_TYDRO_RESERVES.map(
  (reserve) => ({
    symbol: reserve.symbol,
    decimals: reserve.decimals,
    address: reserve.address as Address,
    isKbtcBoost: reserve.symbol === "kBTC",
  })
);

export const TYDRO_RESERVE_BY_ADDRESS: ReadonlyMap<string, TydroReserveConfig> =
  new Map(TYDRO_RESERVES.map((r) => [r.address.toLowerCase(), r]));

export const TYDRO_RESERVE_BY_SYMBOL: ReadonlyMap<string, TydroReserveConfig> =
  new Map(TYDRO_RESERVES.map((r) => [r.symbol.toLowerCase(), r]));

export const VERIFIED_ECOSYSTEM_PROTOCOLS = [
  { name: "Tydro", href: "https://app.tydro.com" },
  { name: "Merkl", href: "https://app.merkl.xyz/?chain=57073" },
  { name: "InkGM", href: "https://gm.inkonchain.com" },
  { name: "Velodrome", href: "https://velodrome.finance" },
  { name: "Uniswap", href: "https://app.uniswap.org/swap?chain=ink" },
] as const;

export type MaxxAccessMode = "pre_tge_open" | "token_gated";

export interface MaxxGateConfig {
  mode: MaxxAccessMode;
  tokenAddress: Address | null;
  minHolderBalance: number;
}

export function getMaxxGateConfig(): MaxxGateConfig {
  const rawToken = process.env.NEXT_PUBLIC_MAXX_TOKEN?.trim() ?? "";
  const tokenAddress = isAddress(rawToken) ? (rawToken as Address) : null;
  const parsedMin = Number(process.env.MAXX_HOLDER_MIN_BALANCE ?? "10000");
  const minHolderBalance =
    Number.isFinite(parsedMin) && parsedMin > 0 ? parsedMin : 10000;

  return {
    mode: tokenAddress ? "token_gated" : "pre_tge_open",
    tokenAddress,
    minHolderBalance,
  };
}

export function explorerAddressUrl(address: string): string {
  return `${INK_EXPLORER_URL}/address/${address}`;
}

export function explorerTokenUrl(address: string): string {
  return `${INK_EXPLORER_URL}/token/${address}`;
}

export function explorerBlockUrl(blockNumber: number | bigint): string {
  return `${INK_EXPLORER_URL}/block/${blockNumber.toString()}`;
}

export function explorerTxUrl(txHash: string): string {
  return `${INK_EXPLORER_URL}/tx/${txHash}`;
}
