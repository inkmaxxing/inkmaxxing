import { type Address, formatUnits, type Hex, isAddress } from "viem";
import {
  TYDRO_POOL_DATA_PROVIDER_ABI,
  TYDRO_PRICE_ORACLE_ABI,
} from "./abis";
import { inkPublicClient, UpstreamError } from "./client";
import {
  INK_CHAIN_ID,
  INK_CONTRACTS,
  TYDRO_RESERVE_BY_ADDRESS,
  TYDRO_RESERVE_BY_SYMBOL,
  TYDRO_RESERVES,
  type TydroReserveConfig,
} from "./constants";
import type {
  DisplayRateLabel,
  MerklClaimPayload,
  MerklOpportunity,
  MerklTokenInfo,
  MerklUserRewardItem,
  MerklUserRewardsSummary,
  TydroReserveRateSummary,
} from "./types";

const MERKL_API_BASE = "https://api.merkl.xyz/v4";
const OPPORTUNITIES_CACHE_TTL_MS = 60_000;
const MERKL_TIMEOUT_MS = 12_000;
const SECONDS_PER_YEAR = 31_536_000;
const RAY = 1e27;

interface RawMerklToken {
  address?: string;
  symbol?: string;
  displaySymbol?: string;
  name?: string;
  decimals?: number;
  price?: number | null;
  type?: string;
}

interface RawMerklRewardBreakdown {
  token?: RawMerklToken;
  amount?: string;
  value?: number;
}

interface RawMerklOpportunity {
  id?: string;
  identifier?: string;
  name?: string;
  description?: string;
  status?: string;
  action?: string;
  apr?: number;
  nativeApr?: number;
  totalApr?: number;
  tvl?: number;
  dailyRewards?: number;
  liveCampaigns?: number;
  depositUrl?: string | null;
  explorerAddress?: string | null;
  earliestCampaignEnd?: string | number | null;
  latestCampaignEnd?: string | number | null;
  protocol?: { name?: string; id?: string } | null;
  tokens?: RawMerklToken[];
  rewardsRecord?: {
    breakdowns?: RawMerklRewardBreakdown[];
  } | null;
}

interface RawMerklUserRewardEntry {
  recipient?: string;
  amount?: string;
  claimed?: string;
  pending?: string;
  proofs?: string[];
  token?: RawMerklToken;
}

interface RawMerklUserChainGroup {
  chain?: { id?: number };
  rewards?: RawMerklUserRewardEntry[];
}

export interface TydroLiveReserveRate {
  symbol: string;
  address: Address;
  supplyApyPct: number;
  borrowApyPct: number;
  oraclePriceUsd: number | null;
}

let opportunitiesCache: {
  fetchedAt: number;
  items: MerklOpportunity[];
} | null = null;

let tydroRatesCache: {
  fetchedAt: number;
  byAddress: Map<string, TydroLiveReserveRate>;
} | null = null;

const ORACLE_DECIMALS = 8;

function normalizeReserveSymbol(raw: string): string {
  return raw
    .trim()
    .replace(/^aInkWl(Bit)?/i, "")
    .replace(/^variableDebtInkWl/i, "")
    .replace(/₮/g, "t")
    .toLowerCase();
}

const TYDRO_RESERVE_BY_NORMALIZED_SYMBOL: ReadonlyMap<
  string,
  TydroReserveConfig
> = new Map(
  TYDRO_RESERVES.map((r) => [normalizeReserveSymbol(r.symbol), r])
);

export function rayToCompoundedApyPct(rateRay: bigint): number {
  const apr = Number(rateRay) / RAY;
  if (!Number.isFinite(apr) || apr <= 0) return 0;
  const compounded =
    (Math.pow(1 + apr / SECONDS_PER_YEAR, SECONDS_PER_YEAR) - 1) * 100;
  if (!Number.isFinite(compounded) || compounded < 0) return 0;
  return Number(compounded.toFixed(2));
}

export async function fetchTydroReserveRates(options?: {
  forceRefresh?: boolean;
}): Promise<Map<string, TydroLiveReserveRate>> {
  const now = Date.now();
  if (
    !options?.forceRefresh &&
    tydroRatesCache &&
    now - tydroRatesCache.fetchedAt < OPPORTUNITIES_CACHE_TTL_MS
  ) {
    return tydroRatesCache.byAddress;
  }

  const byAddress = new Map<string, TydroLiveReserveRate>();
  const reserveAddresses = TYDRO_RESERVES.map((r) => r.address);

  try {
    const [results, oraclePricesResult] = await Promise.all([
      inkPublicClient.multicall({
        allowFailure: true,
        contracts: TYDRO_RESERVES.map((reserve) => ({
          address: INK_CONTRACTS.TYDRO_POOL_DATA_PROVIDER,
          abi: TYDRO_POOL_DATA_PROVIDER_ABI,
          functionName: "getReserveData" as const,
          args: [reserve.address] as const,
        })),
      }),
      inkPublicClient
        .readContract({
          address: INK_CONTRACTS.TYDRO_PRICE_ORACLE,
          abi: TYDRO_PRICE_ORACLE_ABI,
          functionName: "getAssetsPrices",
          args: [reserveAddresses],
        })
        .catch(() => TYDRO_RESERVES.map(() => 0n)),
    ]);

    for (let i = 0; i < TYDRO_RESERVES.length; i++) {
      const reserve = TYDRO_RESERVES[i];
      const entry = results[i];
      const priceRaw = oraclePricesResult[i] ?? 0n;
      const priceNum = Number(formatUnits(priceRaw, ORACLE_DECIMALS));
      const oraclePriceUsd =
        Number.isFinite(priceNum) && priceNum > 0
          ? Number(priceNum.toFixed(4))
          : null;

      if (entry?.status === "success") {
        const liquidityRate = entry.result[5];
        const variableBorrowRate = entry.result[6];
        byAddress.set(reserve.address.toLowerCase(), {
          symbol: reserve.symbol,
          address: reserve.address,
          supplyApyPct: rayToCompoundedApyPct(liquidityRate),
          borrowApyPct: rayToCompoundedApyPct(variableBorrowRate),
          oraclePriceUsd,
        });
      }
    }

    if (byAddress.size > 0) {
      tydroRatesCache = { fetchedAt: now, byAddress };
    }
  } catch {
    if (tydroRatesCache) return tydroRatesCache.byAddress;
  }

  return byAddress;
}

function isTydroInkPointsToken(token?: RawMerklToken): boolean {
  if (!token) return false;
  const addr = (token.address ?? "").toLowerCase();
  const sym = (token.symbol ?? "").toLowerCase();
  const displaySym = (token.displaySymbol ?? "").toLowerCase();
  const name = (token.name ?? "").toLowerCase();
  const tokenType = (token.type ?? "").toUpperCase();

  if (addr === INK_CONTRACTS.TYDRO_INK_POINTS_TOKEN.toLowerCase()) return true;
  if (sym.includes("tydroinkpoints") || displaySym.includes("tydroinkpoints")) {
    return true;
  }
  if (name.includes("tydro") && name.includes("point")) return true;
  if (tokenType === "PRETGE" || tokenType === "POINT") {
    return sym.includes("ink") || sym.includes("tydro");
  }
  return false;
}

function isAnyPointsToken(token?: RawMerklToken): boolean {
  if (!token) return false;
  if (isTydroInkPointsToken(token)) return true;
  const tokenType = (token.type ?? "").toUpperCase();
  if (tokenType === "PRETGE" || tokenType === "POINT") return true;
  const sym = (token.symbol ?? "").toLowerCase();
  return sym.includes("point") || sym.endsWith("pts");
}

function normalizeToken(raw?: RawMerklToken): MerklTokenInfo | null {
  if (!raw?.address) return null;
  return {
    address: raw.address,
    symbol: raw.symbol ?? raw.displaySymbol ?? "UNKNOWN",
    displaySymbol: raw.displaySymbol ?? raw.symbol ?? "UNKNOWN",
    name: raw.name ?? raw.symbol ?? "Unknown Token",
    decimals: typeof raw.decimals === "number" ? raw.decimals : 18,
    priceUsd:
      typeof raw.price === "number" && Number.isFinite(raw.price)
        ? raw.price
        : null,
    type: raw.type ?? "TOKEN",
  };
}

function parseTimestamp(value?: string | number | null): number | null {
  if (value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function formatPointsPerDay(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 10_000) return `${(value / 1_000).toFixed(1)}K`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(2)}K`;
  if (value >= 100) return `${Math.round(value)}`;
  if (value >= 1) return `${Number(value.toFixed(1))}`;
  return value.toFixed(2);
}

function matchTydroReserve(
  raw: RawMerklOpportunity,
  inputTokens: MerklTokenInfo[]
): TydroReserveConfig | null {
  const protocolLower = (raw.protocol?.name ?? "").toLowerCase();
  const nameLower = (raw.name ?? "").toLowerCase();
  const nameNormalized = nameLower.replace(/₮/g, "t");
  const isTydro = protocolLower.includes("tydro") || nameLower.includes("tydro");
  if (!isTydro) return null;

  // 1. Prefer exact underlying token address match
  for (const tok of inputTokens) {
    const byAddr = TYDRO_RESERVE_BY_ADDRESS.get(tok.address.toLowerCase());
    if (byAddr) return byAddr;
  }

  // 2. Normalized token symbol match (strips aInkWl / variableDebtInkWl & maps ₮ -> t)
  for (const tok of inputTokens) {
    const cleanSym = normalizeReserveSymbol(tok.symbol);
    const byNorm = TYDRO_RESERVE_BY_NORMALIZED_SYMBOL.get(cleanSym);
    if (byNorm) return byNorm;
    const byRaw = TYDRO_RESERVE_BY_SYMBOL.get(cleanSym);
    if (byRaw) return byRaw;
    if (cleanSym === "usdt" || cleanSym === "usdt0") {
      return TYDRO_RESERVE_BY_NORMALIZED_SYMBOL.get("usdt0") ?? null;
    }
  }

  // 3. Normalized opportunity name match
  for (const reserve of TYDRO_RESERVES) {
    const symNorm = normalizeReserveSymbol(reserve.symbol);
    if (nameNormalized.includes(symNorm)) return reserve;
  }
  if (nameNormalized.includes("usdt")) {
    return TYDRO_RESERVE_BY_NORMALIZED_SYMBOL.get("usdt0") ?? null;
  }

  return null;
}

function matchOpportunityToReserve(
  opp: MerklOpportunity,
  reserve: TydroReserveConfig
): boolean {
  const isTydro =
    opp.protocolName.toLowerCase().includes("tydro") ||
    opp.name.toLowerCase().includes("tydro");
  if (!isTydro) return false;

  const targetAddr = reserve.address.toLowerCase();
  if (opp.inputTokens.some((t) => t.address.toLowerCase() === targetAddr)) {
    return true;
  }

  const targetNorm = normalizeReserveSymbol(reserve.symbol);
  if (
    opp.inputTokens.some((t) => {
      const sym = normalizeReserveSymbol(t.symbol);
      return (
        sym === targetNorm || (targetNorm === "usdt0" && sym === "usdt")
      );
    })
  ) {
    return true;
  }

  const nameNorm = opp.name.toLowerCase().replace(/₮/g, "t");
  return (
    nameNorm.includes(targetNorm) ||
    (targetNorm === "usdt0" && nameNorm.includes("usdt"))
  );
}

export async function fetchTydroReserveRateSummaries(
  opportunities?: MerklOpportunity[]
): Promise<TydroReserveRateSummary[]> {
  const [ratesByAddress, liveOpportunities] = await Promise.all([
    fetchTydroReserveRates(),
    opportunities ? Promise.resolve(opportunities) : fetchLiveInkOpportunities(),
  ]);

  const liveTydroLends = liveOpportunities.filter(
    (o) => o.status === "LIVE" && o.action === "LEND"
  );

  return TYDRO_RESERVES.map((reserve) => {
    const liveRate = ratesByAddress.get(reserve.address.toLowerCase());
    const supplyApyPct = liveRate?.supplyApyPct ?? 0;
    const borrowApyPct = liveRate?.borrowApyPct ?? 0;

    const matchingLends = liveTydroLends.filter((o) =>
      matchOpportunityToReserve(o, reserve)
    );
    const bestLend =
      matchingLends.sort(
        (a, b) =>
          b.merklAprPct - a.merklAprPct ||
          Number(b.isTydroInkPoints) - Number(a.isTydroInkPoints)
      )[0] ?? null;

    const merklSupplyAprPct = bestLend?.merklAprPct ?? 0;
    const totalSupplyApyPct = Number(
      (supplyApyPct + merklSupplyAprPct).toFixed(2)
    );
    const isTydroInkPoints = matchingLends.some((o) => o.isTydroInkPoints);

    let incentiveLabel: string | null =
      bestLend?.incentiveLabel ??
      matchingLends.find((o) => o.incentiveLabel)?.incentiveLabel ??
      null;
    if (!incentiveLabel) {
      if (reserve.isKbtcBoost) {
        incentiveLabel = "25% kBTC S2 Boost";
      } else if (isTydroInkPoints) {
        incentiveLabel = "TydroInkPoints Active";
      }
    }

    return {
      symbol: reserve.symbol,
      address: reserve.address,
      decimals: reserve.decimals,
      isKbtcBoost: reserve.isKbtcBoost,
      supplyApyPct,
      borrowApyPct,
      merklSupplyAprPct,
      totalSupplyApyPct,
      oraclePriceUsd: liveRate?.oraclePriceUsd ?? null,
      isTydroInkPoints,
      incentiveLabel,
    };
  });
}

async function fetchMerklJson<T>(url: string): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), MERKL_TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": "INKMAXXING-Telemetry/1.0",
      },
      cache: "no-store",
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new UpstreamError(
        "merkl",
        `Merkl API returned HTTP ${res.status} for ${url}`,
        502
      );
    }

    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof UpstreamError) throw err;
    const message =
      err instanceof Error ? err.message : "Unknown Merkl upstream error";
    throw new UpstreamError(
      "merkl",
      `Merkl API request failed: ${message}`,
      502
    );
  } finally {
    clearTimeout(timeout);
  }
}

function normalizeOpportunity(
  raw: RawMerklOpportunity,
  tydroRates: Map<string, TydroLiveReserveRate>
): MerklOpportunity {
  const inputTokens = (raw.tokens ?? [])
    .map(normalizeToken)
    .filter((t): t is MerklTokenInfo => t !== null);

  const rewardTokenMap = new Map<string, MerklTokenInfo>();
  let hasTydroInkPoints = false;
  let dailyPointsAmount: number | null = null;
  let pointsSymbol: string | null = null;

  for (const breakdown of raw.rewardsRecord?.breakdowns ?? []) {
    const tok = breakdown.token;
    if (isTydroInkPointsToken(tok)) {
      hasTydroInkPoints = true;
    }

    if (isAnyPointsToken(tok)) {
      const sym = tok?.displaySymbol ?? tok?.symbol ?? "Points";
      const dec = typeof tok?.decimals === "number" ? tok.decimals : 18;
      let amt: number | null = null;
      if (
        typeof breakdown.value === "number" &&
        Number.isFinite(breakdown.value) &&
        breakdown.value > 0
      ) {
        amt = breakdown.value;
      } else if (breakdown.amount) {
        try {
          const parsed = Number(formatUnits(BigInt(breakdown.amount), dec));
          if (Number.isFinite(parsed) && parsed > 0) amt = parsed;
        } catch {
          amt = null;
        }
      }

      if (
        pointsSymbol === null ||
        isTydroInkPointsToken(tok) ||
        (amt !== null && (dailyPointsAmount === null || amt > dailyPointsAmount))
      ) {
        pointsSymbol = sym;
        if (amt !== null) dailyPointsAmount = Number(amt.toFixed(2));
      }
    }

    const normalized = normalizeToken(tok);
    if (normalized) {
      rewardTokenMap.set(normalized.address.toLowerCase(), normalized);
    }
  }

  const nameLower = (raw.name ?? "").toLowerCase();
  const isKbtcRelated =
    nameLower.includes("kbtc") ||
    inputTokens.some((t) => t.symbol.toLowerCase() === "kbtc");

  const action = (raw.action ?? "UNKNOWN").toUpperCase();
  const merklAprPct =
    typeof raw.apr === "number" && Number.isFinite(raw.apr) && raw.apr > 0
      ? Number(raw.apr.toFixed(2))
      : 0;
  const rawNativeApr =
    typeof raw.nativeApr === "number" &&
    Number.isFinite(raw.nativeApr) &&
    raw.nativeApr >= 0.005
      ? Number(raw.nativeApr.toFixed(2))
      : null;
  const rawTotalApr =
    typeof raw.totalApr === "number" &&
    Number.isFinite(raw.totalApr) &&
    raw.totalApr >= 0.005
      ? Number(raw.totalApr.toFixed(2))
      : null;

  const matchedReserve = matchTydroReserve(raw, inputTokens);
  const onChainRate = matchedReserve
    ? tydroRates.get(matchedReserve.address.toLowerCase()) ?? null
    : null;

  const nativeSupplyApyPct =
    onChainRate !== null
      ? onChainRate.supplyApyPct
      : action === "LEND"
        ? rawNativeApr
        : null;
  const nativeBorrowApyPct =
    onChainRate !== null ? onChainRate.borrowApyPct : null;

  let displayRatePct: number | null = null;
  let displayRateLabel: DisplayRateLabel = null;

  if (action === "BORROW") {
    if (nativeBorrowApyPct !== null && nativeBorrowApyPct > 0) {
      displayRatePct = nativeBorrowApyPct;
      displayRateLabel = "Borrow APY";
    } else if (merklAprPct > 0) {
      displayRatePct = merklAprPct;
      displayRateLabel = "Total APY";
    }
  } else if (action === "LEND") {
    const supplyApy = nativeSupplyApyPct ?? 0;
    if (supplyApy > 0 && merklAprPct > 0) {
      displayRatePct = Number((supplyApy + merklAprPct).toFixed(2));
      displayRateLabel = "Total APY";
    } else if (supplyApy > 0) {
      displayRatePct = supplyApy;
      displayRateLabel = "Supply APY";
    } else if (merklAprPct > 0) {
      displayRatePct = merklAprPct;
      displayRateLabel = "Total APY";
    } else if (rawTotalApr !== null && rawTotalApr > 0) {
      displayRatePct = rawTotalApr;
      displayRateLabel = "Total APY";
    }
  } else {
    if (merklAprPct > 0) {
      displayRatePct = merklAprPct;
      displayRateLabel = "Total APY";
    } else if (rawTotalApr !== null && rawTotalApr > 0) {
      displayRatePct = rawTotalApr;
      displayRateLabel = "Total APY";
    }
  }

  const dailyIncentiveUsd =
    typeof raw.dailyRewards === "number" && Number.isFinite(raw.dailyRewards)
      ? raw.dailyRewards
      : 0;

  let incentiveLabel: string | null = null;
  if (pointsSymbol && dailyPointsAmount !== null && dailyPointsAmount > 0) {
    incentiveLabel = `${pointsSymbol} · ${formatPointsPerDay(dailyPointsAmount)}/day`;
  } else if (isKbtcRelated) {
    incentiveLabel = "25% kBTC Boost";
  } else if (hasTydroInkPoints) {
    incentiveLabel = "TydroInkPoints Active";
  } else if (dailyIncentiveUsd <= 0) {
    incentiveLabel = "Points Campaign";
  }

  return {
    id: String(raw.id ?? raw.identifier ?? ""),
    identifier: String(raw.identifier ?? raw.id ?? ""),
    name: (raw.name ?? "Ink Opportunity").trim(),
    description: (raw.description ?? "").trim(),
    status: (raw.status ?? "UNKNOWN").toUpperCase(),
    action,
    protocolName: raw.protocol?.name ?? "Ink Protocol",
    apr: displayRatePct ?? merklAprPct,
    tvlUsd:
      typeof raw.tvl === "number" && Number.isFinite(raw.tvl) ? raw.tvl : 0,
    dailyRewardsUsd: dailyIncentiveUsd,
    liveCampaigns:
      typeof raw.liveCampaigns === "number" &&
      Number.isFinite(raw.liveCampaigns)
        ? raw.liveCampaigns
        : 0,
    depositUrl: raw.depositUrl ?? null,
    explorerAddress: raw.explorerAddress ?? null,
    isTydroInkPoints: hasTydroInkPoints,
    isKbtcRelated,
    inputTokens,
    rewardTokens: Array.from(rewardTokenMap.values()),
    earliestCampaignEnd: parseTimestamp(raw.earliestCampaignEnd),
    latestCampaignEnd: parseTimestamp(raw.latestCampaignEnd),
    nativeSupplyApyPct,
    nativeBorrowApyPct,
    merklAprPct,
    displayRatePct,
    displayRateLabel,
    dailyIncentiveUsd,
    dailyPointsAmount,
    pointsSymbol,
    incentiveLabel,
  };
}

export async function fetchLiveInkOpportunities(options?: {
  forceRefresh?: boolean;
}): Promise<MerklOpportunity[]> {
  const now = Date.now();
  if (
    !options?.forceRefresh &&
    opportunitiesCache &&
    now - opportunitiesCache.fetchedAt < OPPORTUNITIES_CACHE_TTL_MS
  ) {
    return opportunitiesCache.items;
  }

  const liveUrl = `${MERKL_API_BASE}/opportunities/?chainId=${INK_CHAIN_ID}&status=LIVE&items=50`;
  const pointsUrl = `${MERKL_API_BASE}/opportunities/?chainId=${INK_CHAIN_ID}&tokenTypes=POINT,PRETGE&items=50`;

  const [liveRaw, pointsRaw, tydroRates] = await Promise.all([
    fetchMerklJson<RawMerklOpportunity[]>(liveUrl),
    fetchMerklJson<RawMerklOpportunity[]>(pointsUrl),
    fetchTydroReserveRates({ forceRefresh: options?.forceRefresh }),
  ]);

  if (!Array.isArray(liveRaw) || !Array.isArray(pointsRaw)) {
    throw new UpstreamError(
      "merkl",
      "Merkl opportunities endpoint returned an unexpected payload shape",
      502
    );
  }

  const deduped = new Map<string, MerklOpportunity>();
  for (const item of [...liveRaw, ...pointsRaw]) {
    const normalized = normalizeOpportunity(item, tydroRates);
    if (!normalized.id) continue;

    const existing = deduped.get(normalized.id);
    if (!existing) {
      deduped.set(normalized.id, normalized);
    } else {
      deduped.set(normalized.id, {
        ...existing,
        isTydroInkPoints:
          existing.isTydroInkPoints || normalized.isTydroInkPoints,
        isKbtcRelated: existing.isKbtcRelated || normalized.isKbtcRelated,
        dailyPointsAmount:
          existing.dailyPointsAmount ?? normalized.dailyPointsAmount,
        pointsSymbol: existing.pointsSymbol ?? normalized.pointsSymbol,
        incentiveLabel: existing.incentiveLabel ?? normalized.incentiveLabel,
        rewardTokens:
          existing.rewardTokens.length >= normalized.rewardTokens.length
            ? existing.rewardTokens
            : normalized.rewardTokens,
      });
    }
  }

  const sorted = Array.from(deduped.values()).sort((a, b) => {
    const aLive = a.status === "LIVE" ? 1 : 0;
    const bLive = b.status === "LIVE" ? 1 : 0;
    if (aLive !== bLive) return bLive - aLive;
    const aRate = a.displayRatePct ?? 0;
    const bRate = b.displayRatePct ?? 0;
    if (bRate !== aRate) return bRate - aRate;
    return b.tvlUsd - a.tvlUsd;
  });

  opportunitiesCache = {
    fetchedAt: now,
    items: sorted,
  };

  return sorted;
}

function safeBigInt(raw?: string): bigint {
  if (!raw) return 0n;
  try {
    return BigInt(raw);
  } catch {
    return 0n;
  }
}

function formatPointsDisplay(value: number): string {
  if (value <= 0) return "0";
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(2)}K`;
  if (value >= 1) return value.toFixed(2);
  return value.toFixed(4);
}

export async function fetchUserMerklRewards(
  address: Address
): Promise<MerklUserRewardsSummary> {
  const url = `${MERKL_API_BASE}/users/${address}/rewards?chainId=${INK_CHAIN_ID}`;
  const groups = await fetchMerklJson<RawMerklUserChainGroup[]>(url);

  if (!Array.isArray(groups)) {
    throw new UpstreamError(
      "merkl",
      "Merkl user rewards endpoint returned an unexpected payload shape",
      502
    );
  }

  const pointsRewards: MerklUserRewardItem[] = [];
  const claimableErc20Rewards: MerklUserRewardItem[] = [];

  const claimUsers: Address[] = [];
  const claimTokens: Address[] = [];
  const claimAmounts: string[] = [];
  const claimProofs: Hex[][] = [];

  let totalPointsRaw = 0n;
  let totalPointsFormatted = 0;
  let totalClaimableUsd = 0;

  for (const group of groups) {
    const chainId = group.chain?.id;
    if (chainId !== undefined && chainId !== INK_CHAIN_ID) continue;

    for (const reward of group.rewards ?? []) {
      const token = reward.token;
      if (!token?.address || !isAddress(token.address)) continue;

      const decimals = typeof token.decimals === "number" ? token.decimals : 18;
      const amountRaw = safeBigInt(reward.amount);
      const claimedRaw = safeBigInt(reward.claimed);
      const pendingRaw = safeBigInt(reward.pending);
      const claimableRaw = amountRaw > claimedRaw ? amountRaw - claimedRaw : 0n;

      const amountFormatted = Number(formatUnits(amountRaw, decimals));
      const claimableFormatted = Number(formatUnits(claimableRaw, decimals));
      const priceUsd =
        typeof token.price === "number" && Number.isFinite(token.price)
          ? token.price
          : null;
      const claimableUsd =
        priceUsd !== null ? claimableFormatted * priceUsd : null;

      const tokenType = (token.type ?? "TOKEN").toUpperCase();
      const isPoints = isAnyPointsToken(token);

      const validProofs = (reward.proofs ?? []).filter(
        (p): p is Hex => typeof p === "string" && p.startsWith("0x")
      );

      const item: MerklUserRewardItem = {
        tokenAddress: token.address as Address,
        symbol: token.symbol ?? token.displaySymbol ?? "UNKNOWN",
        name: token.name ?? token.symbol ?? "Unknown Reward",
        decimals,
        tokenType,
        isTydroInkPoints: isTydroInkPointsToken(token),
        amountRaw: amountRaw.toString(),
        claimedRaw: claimedRaw.toString(),
        claimableRaw: claimableRaw.toString(),
        pendingRaw: pendingRaw.toString(),
        amountFormatted,
        claimableFormatted,
        priceUsd,
        claimableUsd,
        hasProof: validProofs.length > 0,
      };

      if (isPoints) {
        pointsRewards.push(item);
        totalPointsRaw += amountRaw;
        totalPointsFormatted += amountFormatted;
      } else if (claimableRaw > 0n) {
        claimableErc20Rewards.push(item);
        if (claimableUsd !== null) {
          totalClaimableUsd += claimableUsd;
        }
        if (validProofs.length > 0) {
          const recipient =
            reward.recipient && isAddress(reward.recipient)
              ? (reward.recipient as Address)
              : address;
          claimUsers.push(recipient);
          claimTokens.push(token.address as Address);
          claimAmounts.push(amountRaw.toString());
          claimProofs.push(validProofs);
        }
      }
    }
  }

  const claimPayload: MerklClaimPayload = {
    distributor: INK_CONTRACTS.MERKL_DISTRIBUTOR,
    users: claimUsers,
    tokens: claimTokens,
    amounts: claimAmounts,
    proofs: claimProofs,
  };

  return {
    totalPointsRaw: totalPointsRaw.toString(),
    totalPointsFormatted,
    pointsDisplay: formatPointsDisplay(totalPointsFormatted),
    pointsRewards,
    claimableErc20Rewards,
    totalClaimableUsd: Number(totalClaimableUsd.toFixed(2)),
    claimPayload,
  };
}
