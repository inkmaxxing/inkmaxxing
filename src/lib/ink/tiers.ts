import type {
  BlockscoutEnrichment,
  GmTelemetry,
  IndexerMode,
  KbtcBoostTelemetry,
  MaxxingTierInfo,
  MaxxingTierLevel,
  MerklUserRewardsSummary,
  NextTierPlan,
  TierUnlockRequirement,
  TydroReservePosition,
} from "./types";

export const MAXXING_TIERS: readonly MaxxingTierInfo[] = [
  {
    level: 0,
    name: "Not Maxxing",
    tagline: "Connect on Ink 57073 and complete your first routine leg.",
    accentLevel: 0,
    artifactVariant: "footprint",
  },
  {
    level: 1,
    name: "Lite Maxxing",
    tagline: "Initial Ink cadence started — add Tydro or Merkl activity next.",
    accentLevel: 1,
    artifactVariant: "footprint",
  },
  {
    level: 2,
    name: "Mid Maxxing",
    tagline: "Consistent routine with early Tydro or Merkl points accrual.",
    accentLevel: 2,
    artifactVariant: "multipliers",
  },
  {
    level: 3,
    name: "Super Maxxing",
    tagline: "Multi-leg active across InkGM, Tydro reserves, and Merkl.",
    accentLevel: 3,
    artifactVariant: "sybil",
  },
  {
    level: 4,
    name: "Ultra Maxxing",
    tagline: "Peak activity density — deep Tydro collateral, Merkl points & fresh cadence.",
    accentLevel: 4,
    artifactVariant: "readiness",
  },
] as const;

export function getTierByLevel(level: number): MaxxingTierInfo {
  const clamped = Math.max(0, Math.min(4, Math.round(level))) as MaxxingTierLevel;
  return MAXXING_TIERS[clamped] ?? MAXXING_TIERS[0];
}

export interface TierComputationInputs {
  isContract: boolean;
  nativeEth: number;
  txCount: number;
  walletReservesUsd: number;
  netPortfolioUsd: number;
  gm: GmTelemetry;
  totalSuppliedUsd: number;
  totalBorrowedUsd: number;
  healthFactor: number | null;
  activeSuppliedReserveCount: number;
  activeWalletReserveCount: number;
  reserves: TydroReservePosition[];
  kbtcBoost: KbtcBoostTelemetry;
  merkl: MerklUserRewardsSummary;
  indexerMode: IndexerMode;
  explorerEnrichment: BlockscoutEnrichment;
}

export interface ComputedTierResult {
  currentTier: MaxxingTierInfo;
  nextTier: NextTierPlan | null;
  activePrimitivesCount: number;
}

function formatUsd(value: number): string {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(2)}K`;
  return `$${value.toFixed(2)}`;
}

export function computeMaxxingTier(
  input: TierComputationInputs
): ComputedTierResult {
  const hasGmEver = input.gm.lastGmTimestamp > 0;
  const hasFreshGm =
    hasGmEver &&
    input.gm.hoursSinceLastGm !== null &&
    input.gm.hoursSinceLastGm <= 72;
  const hasTydroPosition =
    input.totalSuppliedUsd >= 25 || input.totalBorrowedUsd >= 10;
  const hasMidTydro = input.totalSuppliedUsd >= 250;
  const hasDeepTydro =
    input.totalSuppliedUsd >= 5_000 ||
    (input.totalSuppliedUsd >= 1_000 &&
      (input.kbtcBoost.active || input.activeSuppliedReserveCount >= 2));

  const hasMerklPoints = input.merkl.totalPointsFormatted > 0;
  const hasStrongMerklPoints = input.merkl.totalPointsFormatted >= 100;
  const hasMerklAny =
    hasMerklPoints || input.merkl.claimableErc20Rewards.length > 0;

  const uniqueAssetsCount = input.reserves.filter(
    (r) => r.supplied > 0 || r.walletBalance > 0
  ).length;
  const safeHealth =
    input.healthFactor === null || input.healthFactor >= 1.5;

  let activePrimitivesCount = 0;
  if (input.txCount > 0) activePrimitivesCount += 1;
  if (hasGmEver) activePrimitivesCount += 1;
  if (input.totalSuppliedUsd > 0 || input.totalBorrowedUsd > 0) {
    activePrimitivesCount += 1;
  }
  if (hasMerklAny) activePrimitivesCount += 1;

  // Deterministic 5-tier activity density ladder (0 -> 4)
  const qualifiesTier1 =
    hasGmEver ||
    input.txCount >= 1 ||
    input.walletReservesUsd >= 10 ||
    input.totalSuppliedUsd > 0 ||
    hasMerklAny;

  const qualifiesTier2 =
    hasTydroPosition ||
    hasMerklAny ||
    (hasGmEver && input.txCount >= 10) ||
    (input.txCount >= 20 && uniqueAssetsCount >= 2);

  const qualifiesTier3 =
    hasMidTydro &&
    (hasMerklAny || input.kbtcBoost.active) &&
    (hasGmEver || (input.txCount >= 25 && uniqueAssetsCount >= 2)) &&
    (input.healthFactor === null || input.healthFactor >= 1.35);

  const qualifiesTier4 =
    hasDeepTydro &&
    hasStrongMerklPoints &&
    hasFreshGm &&
    input.txCount >= 50 &&
    safeHealth;

  let level: MaxxingTierLevel = 0;
  if (qualifiesTier4) {
    level = 4;
  } else if (qualifiesTier3) {
    level = 3;
  } else if (qualifiesTier2) {
    level = 2;
  } else if (qualifiesTier1) {
    level = 1;
  }

  const currentTier = MAXXING_TIERS[level];

  if (level === 4) {
    return {
      currentTier,
      nextTier: null,
      activePrimitivesCount,
    };
  }

  let unlockRequirements: TierUnlockRequirement[] = [];
  const nextLevel = (level + 1) as MaxxingTierLevel;

  if (nextLevel === 1) {
    unlockRequirements = [
      {
        id: "first-gm",
        title: "Sign your first InkGM check-in",
        detail: hasGmEver
          ? "InkGM check-in confirmed on-chain."
          : "Call gm() on InkGM (0x9F50…2d3F) with 0 ETH protocol fee.",
        completed: hasGmEver,
        routineHash: "/routine?focus=gm#gm",
        actionLabel: "Run InkGM →",
      },
      {
        id: "first-tx",
        title: "Record verified Ink Mainnet activity",
        detail:
          input.txCount >= 1
            ? `${input.txCount.toLocaleString()} outgoing transactions recorded.`
            : "Wrap ETH to WETH or make a swap on Ink (57073).",
        completed: input.txCount >= 1,
        routineHash: "/routine?focus=swap#swap",
        actionLabel: "Wrap / Swap →",
      },
    ];
  } else if (nextLevel === 2) {
    unlockRequirements = [
      {
        id: "start-tydro",
        title: "Open a Tydro supply position ($25+)",
        detail: hasTydroPosition
          ? `${formatUsd(input.totalSuppliedUsd)} supplied on Tydro.`
          : "Supply USDC, USD₮0, WETH, USDG, or kBTC on Tydro Pool.",
        completed: hasTydroPosition,
        routineHash: "/routine?focus=supply#supply",
        actionLabel: "Supply on Tydro →",
      },
      {
        id: "daily-gm-cadence",
        title: "Keep daily InkGM cadence active",
        detail: hasGmEver
          ? input.gm.canGmNow
            ? "24h cooldown ready — refresh your InkGM check-in."
            : "InkGM check-in active within current 24h window."
          : "Run your first InkGM check-in to establish on-chain cadence.",
        completed: hasGmEver && !input.gm.canGmNow,
        routineHash: "/routine?focus=gm#gm",
        actionLabel: "Run InkGM →",
      },
      {
        id: "start-merkl",
        title: "Start accruing Merkl TydroInkPoints",
        detail: hasMerklAny
          ? `${input.merkl.pointsDisplay} points tracked on Merkl v4.`
          : "Supply into a TydroInkPoints reserve to begin live Merkl tracking.",
        completed: hasMerklAny,
        routineHash: "/routine?focus=claim#claim",
        actionLabel: "Claim Merkl →",
      },
    ];
  } else if (nextLevel === 3) {
    unlockRequirements = [
      {
        id: "scale-tydro",
        title: "Scale Tydro collateral to $250+",
        detail: hasMidTydro
          ? `${formatUsd(input.totalSuppliedUsd)} supplied across ${input.activeSuppliedReserveCount} reserve(s).`
          : `Currently ${formatUsd(input.totalSuppliedUsd)} supplied — add collateral on Tydro.`,
        completed: hasMidTydro,
        routineHash: "/routine?focus=supply#supply",
        actionLabel: "Supply on Tydro →",
      },
      {
        id: "merkl-or-kbtc",
        title: "Activate Merkl points or Season 2 kBTC +25% boost",
        detail:
          hasMerklAny || input.kbtcBoost.active
            ? `${input.merkl.pointsDisplay} pts · ${input.kbtcBoost.active ? "kBTC +25% Active" : "Merkl Active"}`
            : "Accrue TydroInkPoints or supply kBTC for the 25% Season 2 boost.",
        completed: hasMerklAny || input.kbtcBoost.active,
        routineHash: "/routine?focus=claim#claim",
        actionLabel: "Claim Merkl →",
      },
      {
        id: "cadence-diversity",
        title: "Maintain InkGM + multi-asset Ink diversity",
        detail:
          hasGmEver || (input.txCount >= 25 && uniqueAssetsCount >= 2)
            ? `${input.txCount.toLocaleString()} txs · ${uniqueAssetsCount} verified Ink assets`
            : "Sign InkGM and build wrap/swap diversity across 2+ Ink reserves.",
        completed: hasGmEver || (input.txCount >= 25 && uniqueAssetsCount >= 2),
        routineHash: hasGmEver ? "/routine?focus=swap#swap" : "/routine?focus=gm#gm",
        actionLabel: hasGmEver ? "Wrap / Swap →" : "Run InkGM →",
      },
    ];
  } else if (nextLevel === 4) {
    unlockRequirements = [
      {
        id: "deep-tydro",
        title: "Reach deep Tydro collateral ($5K+ or $1K+ with kBTC / multi-reserve)",
        detail: hasDeepTydro
          ? `${formatUsd(input.totalSuppliedUsd)} supplied · ${input.activeSuppliedReserveCount} reserve(s) · ${input.kbtcBoost.active ? "kBTC +25%" : "Multi-reserve"}`
          : `Currently ${formatUsd(input.totalSuppliedUsd)} supplied across ${input.activeSuppliedReserveCount} reserve(s).`,
        completed: hasDeepTydro,
        routineHash: "/routine?focus=supply#supply",
        actionLabel: "Supply on Tydro →",
      },
      {
        id: "strong-merkl",
        title: "Accrue 100+ live Merkl TydroInkPoints",
        detail: hasStrongMerklPoints
          ? `${input.merkl.pointsDisplay} TydroInkPoints tracked.`
          : `Currently ${input.merkl.pointsDisplay} TydroInkPoints — keep Tydro positions active.`,
        completed: hasStrongMerklPoints,
        routineHash: "/routine?focus=claim#claim",
        actionLabel: "Claim Merkl →",
      },
      {
        id: "fresh-gm",
        title: "Keep fresh InkGM cadence (within 72h)",
        detail: hasFreshGm
          ? `Last InkGM ${input.gm.hoursSinceLastGm?.toFixed(1)}h ago.`
          : "Refresh your daily InkGM call on Ink Mainnet (57073).",
        completed: hasFreshGm,
        routineHash: "/routine?focus=gm#gm",
        actionLabel: "Run InkGM →",
      },
      {
        id: "deep-tx-cadence",
        title: "Build 50+ verified Ink transactions & safe Health Factor",
        detail:
          input.txCount >= 50 && safeHealth
            ? `${input.txCount.toLocaleString()} txs · Safe Health Factor.`
            : `${input.txCount.toLocaleString()}/50 txs · HF ${input.healthFactor === null ? "∞" : input.healthFactor.toFixed(2)}.`,
        completed: input.txCount >= 50 && safeHealth,
        routineHash: "/routine?focus=swap#swap",
        actionLabel: "Wrap / Swap →",
      },
    ];
  }

  return {
    currentTier,
    nextTier: {
      level: nextLevel,
      name: MAXXING_TIERS[nextLevel].name,
      unlockRequirements,
    },
    activePrimitivesCount,
  };
}
