import {
  type Address,
  formatEther,
  formatUnits,
  getAddress,
  keccak256,
  toHex,
} from "viem";
import {
  ERC20_ABI,
  INK_GM_ABI,
  TYDRO_POOL_ABI,
  TYDRO_POOL_DATA_PROVIDER_ABI,
  TYDRO_PRICE_ORACLE_ABI,
} from "./abis";
import { inkPublicClient, UpstreamError } from "./client";
import {
  explorerAddressUrl,
  explorerBlockUrl,
  getMaxxGateConfig,
  INK_CHAIN_ID,
  INK_CONTRACTS,
  INK_GM_COOLDOWN_SECONDS,
  INK_NETWORK_NAME,
  INKMAXXING_DISCLAIMER,
  TYDRO_RESERVES,
} from "./constants";
import {
  fetchLiveInkOpportunities,
  fetchTydroReserveRates,
  fetchUserMerklRewards,
  rayToCompoundedApyPct,
} from "./merkl";
import { computeMaxxingTier } from "./tiers";
import type {
  BlockscoutEnrichment,
  IndexerMode,
  MerklOpportunity,
  MerklRecommendedOpportunity,
  TydroReservePosition,
  WalletProgressResult,
} from "./types";

const ORACLE_DECIMALS = 8;
const BLOCKSCOUT_V2_BASE = "https://api.blockscout.com/57073/api/v2";

interface BlockscoutTxItem {
  timestamp?: string;
  to?: { hash?: string; is_contract?: boolean } | null;
  fee?: { value?: string } | null;
}

interface BlockscoutTxResponse {
  items?: BlockscoutTxItem[];
}

async function fetchOptionalBlockscoutEnrichment(address: Address): Promise<{
  indexerMode: IndexerMode;
  enrichment: BlockscoutEnrichment;
}> {
  const apiKey = process.env.BLOCKSCOUT_API_KEY?.trim();
  if (!apiKey) {
    return {
      indexerMode: "rpc-direct",
      enrichment: {
        activeWeeks: null,
        uniqueContracts: null,
        gasSpentEth: null,
        timingEntropyScore: null,
        sampledTxCount: null,
      },
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);

  try {
    const url = `${BLOCKSCOUT_V2_BASE}/addresses/${address}/transactions?apikey=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: controller.signal,
    });

    if (!res.ok) {
      return {
        indexerMode: "rpc-direct",
        enrichment: {
          activeWeeks: null,
          uniqueContracts: null,
          gasSpentEth: null,
          timingEntropyScore: null,
          sampledTxCount: null,
        },
      };
    }

    const payload = (await res.json()) as BlockscoutTxResponse;
    const items = Array.isArray(payload.items) ? payload.items : [];

    const weekBuckets = new Set<string>();
    const contracts = new Set<string>();
    const hourBuckets = new Array<number>(24).fill(0);
    let totalGasWei = 0n;

    for (const item of items) {
      if (item.timestamp) {
        const dt = new Date(item.timestamp);
        if (!Number.isNaN(dt.getTime())) {
          const weekIndex = Math.floor(dt.getTime() / (7 * 86_400_000));
          weekBuckets.add(String(weekIndex));
          hourBuckets[dt.getUTCHours()] += 1;
        }
      }
      if (item.to?.hash && item.to.is_contract) {
        contracts.add(item.to.hash.toLowerCase());
      }
      if (item.fee?.value) {
        try {
          totalGasWei += BigInt(item.fee.value);
        } catch {
          // ignore malformed fee
        }
      }
    }

    let entropyScore: number | null = null;
    if (items.length >= 3) {
      let shannon = 0;
      for (const count of hourBuckets) {
        if (count > 0) {
          const p = count / items.length;
          shannon -= p * Math.log2(p);
        }
      }
      const maxEntropy = Math.log2(Math.min(24, items.length));
      entropyScore =
        maxEntropy > 0 ? Math.round((shannon / maxEntropy) * 100) : 0;
    }

    return {
      indexerMode: "blockscout-enriched",
      enrichment: {
        activeWeeks: weekBuckets.size,
        uniqueContracts: contracts.size,
        gasSpentEth: Number(formatEther(totalGasWei)),
        timingEntropyScore: entropyScore,
        sampledTxCount: items.length,
      },
    };
  } catch {
    return {
      indexerMode: "rpc-direct",
      enrichment: {
        activeWeeks: null,
        uniqueContracts: null,
        gasSpentEth: null,
        timingEntropyScore: null,
        sampledTxCount: null,
      },
    };
  } finally {
    clearTimeout(timeout);
  }
}

function selectTopOpportunities(
  opportunities: MerklOpportunity[],
  reserves: TydroReservePosition[]
): MerklRecommendedOpportunity[] {
  const walletSymbols = new Set(
    reserves
      .filter((r) => r.walletBalance > 0)
      .map((r) => r.symbol.toLowerCase())
  );
  const suppliedSymbols = new Set(
    reserves.filter((r) => r.supplied > 0).map((r) => r.symbol.toLowerCase())
  );

  const liveOpps = opportunities.filter((o) => o.status === "LIVE");
  const pool = liveOpps.length > 0 ? liveOpps : opportunities;

  const ranked = pool.map((opp) => {
    const matchedWallet: string[] = [];
    const matchedSupplied: string[] = [];

    for (const token of opp.inputTokens) {
      const symLower = token.symbol.toLowerCase();
      if (walletSymbols.has(symLower)) matchedWallet.push(token.symbol);
      if (suppliedSymbols.has(symLower)) matchedSupplied.push(token.symbol);
    }

    const matchedSymbols = Array.from(
      new Set([...matchedWallet, ...matchedSupplied])
    );
    const matchesWalletHolding = matchedWallet.length > 0;
    const rateSnippet =
      opp.displayRatePct !== null && opp.displayRateLabel
        ? `${opp.displayRatePct.toFixed(2)}% ${opp.displayRateLabel}`
        : opp.incentiveLabel ?? "Live Points";

    let reason = `Live ${opp.protocolName} campaign (${rateSnippet})`;
    if (matchedWallet.length > 0 && opp.isTydroInkPoints) {
      reason = `Wallet holds ${matchedWallet.join("/")} — deploy to earn TydroInkPoints + ${rateSnippet}`;
    } else if (matchedWallet.length > 0) {
      reason = `Wallet holds ${matchedWallet.join("/")} — ready to deploy (${rateSnippet})`;
    } else if (opp.isKbtcRelated && opp.isTydroInkPoints) {
      reason = `Season 2 kBTC 25% boost + TydroInkPoints (${rateSnippet})`;
    } else if (opp.isTydroInkPoints) {
      reason = `Live TydroInkPoints campaign (${rateSnippet})`;
    }

    const rankScore =
      (matchesWalletHolding ? 100 : 0) +
      (opp.isTydroInkPoints ? 40 : 0) +
      (opp.isKbtcRelated ? 20 : 0) +
      Math.min(30, opp.displayRatePct ?? 0) +
      Math.min(10, Math.log10(Math.max(1, opp.tvlUsd)));

    return {
      opp: {
        ...opp,
        matchesWalletHolding,
        matchedSymbols,
        recommendationReason: reason,
      },
      rankScore,
    };
  });

  return ranked
    .sort((a, b) => b.rankScore - a.rankScore)
    .slice(0, 5)
    .map((entry) => entry.opp);
}

export async function getInkWalletProgress(
  rawAddress: Address
): Promise<WalletProgressResult> {
  const address = getAddress(rawAddress);
  const maxxConfig = getMaxxGateConfig();
  const reserveAddresses = TYDRO_RESERVES.map((r) => r.address);

  const [rpcBundle, merklRewards, opportunities, tydroRates, blockscoutResult] =
    await Promise.all([
      (async () => {
        try {
          const [
            blockNumber,
            nativeBalanceWei,
            txCount,
            bytecode,
            lastGmResult,
            accountDataResult,
            oraclePricesResult,
            walletBalancesResults,
            userReserveDataResults,
            maxxBalanceResult,
          ] = await Promise.all([
            inkPublicClient.getBlockNumber(),
            inkPublicClient.getBalance({ address }),
            inkPublicClient.getTransactionCount({ address }),
            inkPublicClient.getCode({ address }),
            inkPublicClient
              .readContract({
                address: INK_CONTRACTS.INK_GM,
                abi: INK_GM_ABI,
                functionName: "lastGM",
                args: [address],
              })
              .catch(() => 0n),
            inkPublicClient
              .readContract({
                address: INK_CONTRACTS.TYDRO_POOL,
                abi: TYDRO_POOL_ABI,
                functionName: "getUserAccountData",
                args: [address],
              })
              .catch(() => null),
            inkPublicClient
              .readContract({
                address: INK_CONTRACTS.TYDRO_PRICE_ORACLE,
                abi: TYDRO_PRICE_ORACLE_ABI,
                functionName: "getAssetsPrices",
                args: [reserveAddresses],
              })
              .catch(() => TYDRO_RESERVES.map(() => 0n)),
            inkPublicClient.multicall({
              allowFailure: true,
              contracts: TYDRO_RESERVES.map((reserve) => ({
                address: reserve.address,
                abi: ERC20_ABI,
                functionName: "balanceOf" as const,
                args: [address] as const,
              })),
            }),
            inkPublicClient.multicall({
              allowFailure: true,
              contracts: TYDRO_RESERVES.map((reserve) => ({
                address: INK_CONTRACTS.TYDRO_POOL_DATA_PROVIDER,
                abi: TYDRO_POOL_DATA_PROVIDER_ABI,
                functionName: "getUserReserveData" as const,
                args: [reserve.address, address] as const,
              })),
            }),
            maxxConfig.tokenAddress
              ? inkPublicClient
                  .readContract({
                    address: maxxConfig.tokenAddress,
                    abi: ERC20_ABI,
                    functionName: "balanceOf",
                    args: [address],
                  })
                  .catch(() => 0n)
              : Promise.resolve(null),
          ]);

          return {
            blockNumber,
            nativeBalanceWei,
            txCount,
            bytecode,
            lastGmResult,
            accountDataResult,
            oraclePricesResult,
            walletBalancesResults,
            userReserveDataResults,
            maxxBalanceResult,
          };
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Ink RPC failure";
          throw new UpstreamError(
            "rpc",
            `Ink 57073 RPC telemetry failed: ${msg}`,
            503
          );
        }
      })(),
      fetchUserMerklRewards(address),
      fetchLiveInkOpportunities(),
      fetchTydroReserveRates(),
      fetchOptionalBlockscoutEnrichment(address),
    ]);

  const {
    blockNumber,
    nativeBalanceWei,
    txCount,
    bytecode,
    lastGmResult,
    accountDataResult,
    oraclePricesResult,
    walletBalancesResults,
    userReserveDataResults,
    maxxBalanceResult,
  } = rpcBundle;

  const isContract = Boolean(bytecode && bytecode !== "0x");
  const nowSec = Math.floor(Date.now() / 1000);

  const reserveCount = TYDRO_RESERVES.length;
  const lastGmTimestamp = Number(lastGmResult);
  const hoursSinceLastGm =
    lastGmTimestamp > 0
      ? Math.max(0, Number(((nowSec - lastGmTimestamp) / 3600).toFixed(2)))
      : null;
  const nextGmTimestamp =
    lastGmTimestamp > 0 ? lastGmTimestamp + INK_GM_COOLDOWN_SECONDS : null;
  const canGmNow =
    lastGmTimestamp === 0 || nowSec >= lastGmTimestamp + INK_GM_COOLDOWN_SECONDS;

  const oraclePricesRaw: readonly bigint[] = oraclePricesResult;

  const reserves: TydroReservePosition[] = [];
  const heldSymbols: string[] = [];
  let walletReservesUsd = 0;
  let computedSuppliedUsd = 0;
  let computedBorrowedUsd = 0;
  let activeSuppliedReserveCount = 0;
  let activeWalletReserveCount = 0;
  let wethPriceUsd = 0;
  let walletKbtc = 0;
  let tydroSuppliedKbtc = 0;
  let kbtcPriceUsd = 0;

  for (let i = 0; i < reserveCount; i++) {
    const config = TYDRO_RESERVES[i];
    const priceRaw = oraclePricesRaw[i] ?? 0n;
    const priceUsd = Number(formatUnits(priceRaw, ORACLE_DECIMALS));

    if (config.symbol === "WETH") wethPriceUsd = priceUsd;
    if (config.isKbtcBoost) kbtcPriceUsd = priceUsd;

    const balCall = walletBalancesResults[i];
    const walletBalanceRaw =
      balCall?.status === "success" ? balCall.result : 0n;
    const walletBalance = Number(formatUnits(walletBalanceRaw, config.decimals));
    const walletValueUsd = walletBalance * priceUsd;

    const urdCall = userReserveDataResults[i];
    const urd = urdCall?.status === "success" ? urdCall.result : null;

    const suppliedRaw = urd ? urd[0] : 0n;
    const borrowedRaw = urd ? urd[1] + urd[2] : 0n;
    const liquidityRateRaw = urd ? urd[6] : 0n;
    const usageAsCollateralEnabled = urd ? urd[8] : false;

    const supplied = Number(formatUnits(suppliedRaw, config.decimals));
    const borrowed = Number(formatUnits(borrowedRaw, config.decimals));
    const suppliedUsd = supplied * priceUsd;
    const borrowedUsd = borrowed * priceUsd;

    const liveRate = tydroRates.get(config.address.toLowerCase());
    const supplyApyPct =
      liveRate?.supplyApyPct ?? rayToCompoundedApyPct(liquidityRateRaw);
    const borrowApyPct = liveRate?.borrowApyPct ?? 0;

    if (walletBalance > 0) {
      activeWalletReserveCount += 1;
      heldSymbols.push(config.symbol);
    }
    if (supplied > 0) activeSuppliedReserveCount += 1;
    if (config.isKbtcBoost) {
      walletKbtc = walletBalance;
      tydroSuppliedKbtc = supplied;
    }

    walletReservesUsd += walletValueUsd;
    computedSuppliedUsd += suppliedUsd;
    computedBorrowedUsd += borrowedUsd;

    reserves.push({
      symbol: config.symbol,
      address: config.address,
      decimals: config.decimals,
      isKbtcBoost: config.isKbtcBoost,
      priceUsd: Number(priceUsd.toFixed(4)),
      walletBalanceRaw: walletBalanceRaw.toString(),
      walletBalance,
      walletValueUsd: Number(walletValueUsd.toFixed(2)),
      suppliedRaw: suppliedRaw.toString(),
      supplied,
      suppliedUsd: Number(suppliedUsd.toFixed(2)),
      borrowedRaw: borrowedRaw.toString(),
      borrowed,
      borrowedUsd: Number(borrowedUsd.toFixed(2)),
      supplyApyPct,
      borrowApyPct,
      usageAsCollateralEnabled,
    });
  }

  let totalCollateralUsd = computedSuppliedUsd;
  let totalBorrowedUsd = computedBorrowedUsd;
  let availableBorrowsUsd = 0;
  let healthFactor: number | null = null;
  let healthFactorDisplay = "INFINITE";

  if (accountDataResult) {
    const [
      totalCollateralBase,
      totalDebtBase,
      availableBorrowsBase,
      ,
      ,
      healthFactorRaw,
    ] = accountDataResult;
    totalCollateralUsd = Number(formatUnits(totalCollateralBase, ORACLE_DECIMALS));
    totalBorrowedUsd = Number(formatUnits(totalDebtBase, ORACLE_DECIMALS));
    availableBorrowsUsd = Number(
      formatUnits(availableBorrowsBase, ORACLE_DECIMALS)
    );

    if (totalDebtBase > 0n) {
      const hfNum = Number(formatUnits(healthFactorRaw, 18));
      if (Number.isFinite(hfNum) && hfNum < 1e6) {
        healthFactor = Number(hfNum.toFixed(2));
        healthFactorDisplay = healthFactor.toFixed(2);
      }
    }
  }

  const totalSuppliedUsd = Number(
    Math.max(computedSuppliedUsd, totalCollateralUsd).toFixed(2)
  );
  const roundedBorrowedUsd = Number(totalBorrowedUsd.toFixed(2));

  const nativeEth = Number(formatEther(nativeBalanceWei));
  const nativeEthUsd = Number((nativeEth * wethPriceUsd).toFixed(2));
  const netPortfolioUsd = Number(
    Math.max(
      0,
      nativeEthUsd + walletReservesUsd + totalSuppliedUsd - roundedBorrowedUsd
    ).toFixed(2)
  );

  const kbtcBoostActive = walletKbtc > 0 || tydroSuppliedKbtc > 0;
  const kbtcSource =
    tydroSuppliedKbtc > 0
      ? "tydro_supply"
      : walletKbtc > 0
        ? "wallet_balance"
        : "none";

  const kbtcBoost = {
    active: kbtcBoostActive,
    source: kbtcSource as "tydro_supply" | "wallet_balance" | "none",
    boostPct: kbtcBoostActive ? 25 : 0,
    walletKbtc,
    tydroSuppliedKbtc,
    totalKbtcUsd: Number(((walletKbtc + tydroSuppliedKbtc) * kbtcPriceUsd).toFixed(2)),
  };

  let maxxWalletBalance: number | null = null;
  let hasMaxxAccess = maxxConfig.mode === "pre_tge_open";
  if (maxxConfig.tokenAddress && maxxBalanceResult !== null) {
    maxxWalletBalance = Number(formatUnits(maxxBalanceResult, 18));
    hasMaxxAccess = maxxWalletBalance >= maxxConfig.minHolderBalance;
  }

  const gmTelemetry = {
    contract: INK_CONTRACTS.INK_GM,
    lastGmTimestamp,
    hoursSinceLastGm,
    cooldownSeconds: INK_GM_COOLDOWN_SECONDS,
    nextGmTimestamp,
    canGmNow,
  };

  const { currentTier, nextTier, activePrimitivesCount } = computeMaxxingTier({
    isContract,
    nativeEth,
    txCount,
    walletReservesUsd,
    netPortfolioUsd,
    gm: gmTelemetry,
    totalSuppliedUsd,
    totalBorrowedUsd: roundedBorrowedUsd,
    healthFactor,
    activeSuppliedReserveCount,
    activeWalletReserveCount,
    reserves,
    kbtcBoost,
    merkl: merklRewards,
    indexerMode: blockscoutResult.indexerMode,
    explorerEnrichment: blockscoutResult.enrichment,
  });

  const blockNum = Number(blockNumber);
  const tydroSuppliedUsdE2 = Math.round(totalSuppliedUsd * 100);
  const tydroBorrowedUsdE2 = Math.round(roundedBorrowedUsd * 100);

  const proofHash = keccak256(
    toHex(
      JSON.stringify({
        chainId: INK_CHAIN_ID,
        address,
        blockNumber: blockNum,
        tierLevel: currentTier.level,
        tierName: currentTier.name,
        tydroSuppliedUsdE2,
        tydroBorrowedUsdE2,
        merklPointsRaw: merklRewards.totalPointsRaw,
        kbtcBoostActive,
        lastGmTimestamp,
      })
    )
  );

  const topOpportunities = selectTopOpportunities(opportunities, reserves);

  return {
    chainId: INK_CHAIN_ID,
    networkName: INK_NETWORK_NAME,
    address,
    explorerUrl: explorerAddressUrl(address),
    blockNumber: blockNum,
    blockUrl: explorerBlockUrl(blockNum),
    checkedAt: new Date().toISOString(),
    indexerMode: blockscoutResult.indexerMode,
    proofHash,
    disclaimer: INKMAXXING_DISCLAIMER,
    currentTier,
    nextTier,
    activityReport: {
      gm: gmTelemetry,
      tydro: {
        poolAddress: INK_CONTRACTS.TYDRO_POOL,
        totalCollateralUsd: Number(totalCollateralUsd.toFixed(2)),
        totalSuppliedUsd,
        totalBorrowedUsd: roundedBorrowedUsd,
        availableBorrowsUsd: Number(availableBorrowsUsd.toFixed(2)),
        healthFactor,
        healthFactorDisplay,
        activeSuppliedReserveCount,
        activeWalletReserveCount,
        kbtcBoost,
        reserves,
      },
      merkl: merklRewards,
      diversity: {
        isContract,
        nativeEthRaw: nativeBalanceWei.toString(),
        nativeEth: Number(nativeEth.toFixed(6)),
        nativeEthUsd,
        txCount,
        walletReservesUsd: Number(walletReservesUsd.toFixed(2)),
        netPortfolioUsd,
        heldSymbols,
        activePrimitivesCount,
        explorerEnrichment: blockscoutResult.enrichment,
      },
    },
    topOpportunities,
    maxxGate: {
      mode: maxxConfig.mode,
      tokenAddress: maxxConfig.tokenAddress,
      minHolderBalance: maxxConfig.minHolderBalance,
      walletBalance: maxxWalletBalance,
      hasAccess: hasMaxxAccess,
    },
  };
}
