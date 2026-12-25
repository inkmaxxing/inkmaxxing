import type { Address, Hex } from "viem";
import type { MaxxAccessMode } from "./constants";

export type IndexerMode = "rpc-direct" | "blockscout-enriched";

export type DisplayRateLabel = "Supply APY" | "Borrow APY" | "Total APY" | null;

export interface MerklTokenInfo {
  address: string;
  symbol: string;
  displaySymbol: string;
  name: string;
  decimals: number;
  priceUsd: number | null;
  type: string;
}

export interface MerklOpportunity {
  id: string;
  identifier: string;
  name: string;
  description: string;
  status: string;
  action: string;
  protocolName: string;
  apr: number;
  tvlUsd: number;
  dailyRewardsUsd: number;
  liveCampaigns: number;
  depositUrl: string | null;
  explorerAddress: string | null;
  isTydroInkPoints: boolean;
  isKbtcRelated: boolean;
  inputTokens: MerklTokenInfo[];
  rewardTokens: MerklTokenInfo[];
  earliestCampaignEnd: number | null;
  latestCampaignEnd: number | null;
  nativeSupplyApyPct: number | null;
  nativeBorrowApyPct: number | null;
  merklAprPct: number;
  displayRatePct: number | null;
  displayRateLabel: DisplayRateLabel;
  dailyIncentiveUsd: number;
  dailyPointsAmount: number | null;
  pointsSymbol: string | null;
  incentiveLabel: string | null;
}

export interface MerklRecommendedOpportunity extends MerklOpportunity {
  matchesWalletHolding: boolean;
  matchedSymbols: string[];
  recommendationReason: string;
}

export interface TydroReserveRateSummary {
  symbol: string;
  address: Address;
  decimals: number;
  isKbtcBoost: boolean;
  supplyApyPct: number;
  borrowApyPct: number;
  merklSupplyAprPct: number;
  totalSupplyApyPct: number;
  oraclePriceUsd: number | null;
  isTydroInkPoints: boolean;
  incentiveLabel: string | null;
}

export interface MerklUserRewardItem {
  tokenAddress: Address;
  symbol: string;
  name: string;
  decimals: number;
  tokenType: string;
  isTydroInkPoints: boolean;
  amountRaw: string;
  claimedRaw: string;
  claimableRaw: string;
  pendingRaw: string;
  amountFormatted: number;
  claimableFormatted: number;
  priceUsd: number | null;
  claimableUsd: number | null;
  hasProof: boolean;
}

export interface MerklClaimPayload {
  distributor: Address;
  users: Address[];
  tokens: Address[];
  amounts: string[];
  proofs: Hex[][];
}

export interface MerklUserRewardsSummary {
  totalPointsRaw: string;
  totalPointsFormatted: number;
  pointsDisplay: string;
  pointsRewards: MerklUserRewardItem[];
  claimableErc20Rewards: MerklUserRewardItem[];
  totalClaimableUsd: number;
  claimPayload: MerklClaimPayload;
}

export interface TydroReservePosition {
  symbol: string;
  address: Address;
  decimals: number;
  isKbtcBoost: boolean;
  priceUsd: number;
  walletBalanceRaw: string;
  walletBalance: number;
  walletValueUsd: number;
  suppliedRaw: string;
  supplied: number;
  suppliedUsd: number;
  borrowedRaw: string;
  borrowed: number;
  borrowedUsd: number;
  supplyApyPct: number;
  borrowApyPct: number;
  usageAsCollateralEnabled: boolean;
}

export interface GmTelemetry {
  contract: Address;
  lastGmTimestamp: number;
  hoursSinceLastGm: number | null;
  cooldownSeconds: number;
  nextGmTimestamp: number | null;
  canGmNow: boolean;
}

export interface KbtcBoostTelemetry {
  active: boolean;
  source: "tydro_supply" | "wallet_balance" | "none";
  boostPct: number;
  walletKbtc: number;
  tydroSuppliedKbtc: number;
  totalKbtcUsd: number;
}

export interface BlockscoutEnrichment {
  activeWeeks: number | null;
  uniqueContracts: number | null;
  gasSpentEth: number | null;
  timingEntropyScore: number | null;
  sampledTxCount: number | null;
}

export interface MaxxGateStatus {
  mode: MaxxAccessMode;
  tokenAddress: Address | null;
  minHolderBalance: number;
  walletBalance: number | null;
  hasAccess: boolean;
}

export type MaxxingTierLevel = 0 | 1 | 2 | 3 | 4;

export type MaxxingTierName =
  | "Not Maxxing"
  | "Lite Maxxing"
  | "Mid Maxxing"
  | "Super Maxxing"
  | "Ultra Maxxing";

export interface MaxxingTierInfo {
  level: MaxxingTierLevel;
  name: MaxxingTierName;
  tagline: string;
  accentLevel: number;
  artifactVariant: "footprint" | "multipliers" | "sybil" | "readiness";
}

export interface TierUnlockRequirement {
  id: string;
  title: string;
  detail: string;
  completed: boolean;
  routineHash: string;
  actionLabel: string;
}

export interface NextTierPlan {
  level: MaxxingTierLevel;
  name: MaxxingTierName;
  unlockRequirements: TierUnlockRequirement[];
}

export interface WalletActivityReport {
  gm: GmTelemetry;
  tydro: {
    poolAddress: Address;
    totalCollateralUsd: number;
    totalSuppliedUsd: number;
    totalBorrowedUsd: number;
    availableBorrowsUsd: number;
    healthFactor: number | null;
    healthFactorDisplay: string;
    activeSuppliedReserveCount: number;
    activeWalletReserveCount: number;
    kbtcBoost: KbtcBoostTelemetry;
    reserves: TydroReservePosition[];
  };
  merkl: MerklUserRewardsSummary;
  diversity: {
    isContract: boolean;
    nativeEthRaw: string;
    nativeEth: number;
    nativeEthUsd: number;
    txCount: number;
    walletReservesUsd: number;
    netPortfolioUsd: number;
    heldSymbols: string[];
    activePrimitivesCount: number;
    explorerEnrichment: BlockscoutEnrichment;
  };
}

export interface WalletProgressResult {
  chainId: 57073;
  networkName: string;
  address: Address;
  explorerUrl: string;
  blockNumber: number;
  blockUrl: string;
  checkedAt: string;
  indexerMode: IndexerMode;
  proofHash: Hex;
  disclaimer: string;
  currentTier: MaxxingTierInfo;
  nextTier: NextTierPlan | null;
  activityReport: WalletActivityReport;
  topOpportunities: MerklRecommendedOpportunity[];
  maxxGate: MaxxGateStatus;
}
