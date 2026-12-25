"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Coins,
  ExternalLink,
  Flame,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  type Address,
  formatEther,
  formatUnits,
  type Hex,
  maxUint256,
  parseEther,
  parseUnits,
} from "viem";
import {
  useAccount,
  useBalance,
  useChainId,
  usePublicClient,
  useReadContract,
  useReadContracts,
  useSwitchChain,
  useWriteContract,
} from "wagmi";
import { useWalletConnectModal } from "@/components/chrome/WalletConnectModal";
import { DecodeText } from "@/components/motion/DecodeText";
import { InteractiveGlowCard } from "@/components/motion/InteractiveGlowCard";
import { OdometerNumber } from "@/components/motion/OdometerNumber";
import {
  ERC20_ABI,
  INK_GM_ABI,
  MERKL_DISTRIBUTOR_ABI,
  TYDRO_POOL_ABI,
  TYDRO_POOL_DATA_PROVIDER_ABI,
  TYDRO_PRICE_ORACLE_ABI,
  WETH_ABI,
} from "@/lib/ink/abis";
import {
  explorerTxUrl,
  INK_CHAIN_ID,
  INK_CONTRACTS,
  INK_GM_COOLDOWN_SECONDS,
  TYDRO_RESERVES,
} from "@/lib/ink/constants";
import type {
  TydroReserveRateSummary,
  WalletProgressResult,
} from "@/lib/ink/types";

export type RoutineFocus = "gm" | "supply" | "claim" | "swap";

interface RoutineConsoleProps {
  compact?: boolean;
  initialFocus?: RoutineFocus;
  selectedAssetOverride?: string;
  onActionSuccess?: () => void;
}

interface MerklRatesPayload {
  reserveRates?: TydroReserveRateSummary[];
}

type CardKey = "gm" | "tydro" | "merkl" | "wrap";
type CardTxPhase =
  | "idle"
  | "wallet_prompt"
  | "confirming"
  | "syncing"
  | "confirmed"
  | "error";

interface CardTxState {
  phase: CardTxPhase;
  label: string;
  hash?: Hex;
  message?: string;
}

const INITIAL_CARD_STATE: Record<CardKey, CardTxState> = {
  gm: { phase: "idle", label: "" },
  tydro: { phase: "idle", label: "" },
  merkl: { phase: "idle", label: "" },
  wrap: { phase: "idle", label: "" },
};

const ROUTINE_ASSET_SYMBOLS = [
  "WETH",
  "USDC",
  "USD₮0",
  "USDG",
  "kBTC",
  "USDe",
] as const;
const ROUTINE_RESERVES = TYDRO_RESERVES.filter((r) =>
  (ROUTINE_ASSET_SYMBOLS as readonly string[]).includes(r.symbol)
);

const WETH_ADDRESS = "0x4200000000000000000000000000000000000006" as Address;
const KBTC_ADDRESS = "0x73E0C0d45E048D25Fc26Fa3159b0aA04BfA4Db98" as Address;
const USDC_ADDRESS = "0x2D270e6886d130D724215A266106e6832161EAEd" as Address;
const USDT0_ADDRESS = "0x0200C29006150606B650577BBE7B6248F58470c1" as Address;
const ETH_GAS_BUFFER_WEI = parseEther("0.0005");

const QUICK_FILL_PCTS = [25, 50, 75, 100] as const;

function formatUsdCompact(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "$0.00";
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(2)}K`;
  return `$${value.toFixed(2)}`;
}

function formatCountdown(secondsRemaining: number): string {
  const s = Math.max(0, Math.floor(secondsRemaining));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatExactQuickAmount(raw: bigint, decimals: number): string {
  if (raw <= 0n) return "";
  const formatted = formatUnits(raw, decimals);
  if (!formatted.includes(".")) return formatted;
  const [whole, frac = ""] = formatted.split(".");
  const maxFrac = Math.min(decimals, 6);
  const trimmed = frac.slice(0, maxFrac).replace(/0+$/, "");
  return trimmed ? `${whole}.${trimmed}` : whole;
}

function shortTxHash(hash: Hex): string {
  return `${hash.slice(0, 10)}…${hash.slice(-6)}`;
}

function CardTxStatusBanner({ state }: { state: CardTxState }) {
  if (state.phase === "idle") return null;

  const isBusy =
    state.phase === "wallet_prompt" ||
    state.phase === "confirming" ||
    state.phase === "syncing";
  const isError = state.phase === "error";
  const isConfirmed = state.phase === "confirmed";

  return (
    <div
      className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[3px] border px-3 py-2 font-mono text-[11px] ${
        isError
          ? "border-[#ff6b4a]/45 bg-[#1d1113] text-[#ffd1c5]"
          : isConfirmed
            ? "border-[#3df57b]/45 bg-[#0f1b15] text-[#c9ffdb]"
            : "border-[#A486EE]/45 bg-[#151224] text-[#E6DCFF]"
      }`}
    >
      <div className="flex min-w-0 items-center gap-2">
        {isBusy && <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />}
        {isConfirmed && (
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#3df57b]" />
        )}
        {isError && (
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#ff6b4a]" />
        )}
        <span className="truncate">{state.message}</span>
      </div>

      {state.hash && (
        <a
          href={explorerTxUrl(state.hash)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center gap-1 text-[#CBB8F9] underline underline-offset-2 hover:text-white"
        >
          <span>{shortTxHash(state.hash)}</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      )}
    </div>
  );
}

export function RoutineConsole({
  compact = false,
  initialFocus,
  selectedAssetOverride,
  onActionSuccess,
}: RoutineConsoleProps) {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const [manualSymbol, setManualSymbol] = useState<string | null>(null);
  const [tydroMode, setTydroMode] = useState<"supply" | "withdraw">("supply");
  const [tydroAmount, setTydroAmount] = useState<string>("");
  const [withdrawIsMax, setWithdrawIsMax] = useState<boolean>(false);
  const [approvalMode, setApprovalMode] = useState<"exact" | "unlimited">(
    "exact"
  );
  const [justApprovedSymbol, setJustApprovedSymbol] = useState<string | null>(
    null
  );
  const [wrapAmount, setWrapAmount] = useState<string>("");
  const [wrapMode, setWrapMode] = useState<"wrap" | "unwrap">("wrap");
  const [cardStates, setCardStates] =
    useState<Record<CardKey, CardTxState>>(INITIAL_CARD_STATE);

  const followUpTimersRef = useRef<number[]>([]);

  useEffect(() => {
    const interval = setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => {
      clearInterval(interval);
      for (const timer of followUpTimersRef.current) {
        window.clearTimeout(timer);
      }
      followUpTimersRef.current = [];
    };
  }, []);

  const selectedSymbol = manualSymbol ?? selectedAssetOverride ?? "WETH";

  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const publicClient = usePublicClient({ chainId: INK_CHAIN_ID });
  const queryClient = useQueryClient();
  const { openWalletModal, isConnecting } = useWalletConnectModal();
  const { switchChain, isPending: isSwitching } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();

  const isWrongChain = isConnected && chainId !== INK_CHAIN_ID;
  const readyOnInk = Boolean(mounted && isConnected && address && !isWrongChain);

  const selectedReserve = useMemo(
    () =>
      ROUTINE_RESERVES.find(
        (r) => r.symbol.toLowerCase() === selectedSymbol.toLowerCase()
      ) ?? ROUTINE_RESERVES[0],
    [selectedSymbol]
  );

  const { data: nativeEthBal, refetch: refetchEth } = useBalance({
    address,
    chainId: INK_CHAIN_ID,
    query: { enabled: readyOnInk },
  });

  const { data: lastGmRaw, refetch: refetchGm } = useReadContract({
    address: INK_CONTRACTS.INK_GM,
    abi: INK_GM_ABI,
    functionName: "lastGM",
    args: address ? [address] : undefined,
    chainId: INK_CHAIN_ID,
    query: { enabled: readyOnInk },
  });

  const reserveAddresses = useMemo(
    () => ROUTINE_RESERVES.map((r) => r.address),
    []
  );

  const { data: accountData, refetch: refetchAccountData } = useReadContract({
    address: INK_CONTRACTS.TYDRO_POOL,
    abi: TYDRO_POOL_ABI,
    functionName: "getUserAccountData",
    args: address ? [address] : undefined,
    chainId: INK_CHAIN_ID,
    query: { enabled: readyOnInk },
  });

  const { data: oraclePricesData, refetch: refetchOraclePrices } =
    useReadContract({
      address: INK_CONTRACTS.TYDRO_PRICE_ORACLE,
      abi: TYDRO_PRICE_ORACLE_ABI,
      functionName: "getAssetsPrices",
      args: [reserveAddresses],
      chainId: INK_CHAIN_ID,
      query: { enabled: readyOnInk },
    });

  const { data: allowanceData, refetch: refetchAllowance } = useReadContract({
    address: selectedReserve.address,
    abi: ERC20_ABI,
    functionName: "allowance",
    args: address ? [address, INK_CONTRACTS.TYDRO_POOL] : undefined,
    chainId: INK_CHAIN_ID,
    query: { enabled: readyOnInk },
  });

  const { data: walletBalancesData, refetch: refetchWalletBalances } =
    useReadContracts({
      contracts: address
        ? ROUTINE_RESERVES.map((r) => ({
            address: r.address,
            abi: ERC20_ABI,
            functionName: "balanceOf" as const,
            args: [address] as const,
            chainId: INK_CHAIN_ID,
          }))
        : [],
      query: { enabled: readyOnInk },
    });

  const { data: userReservesData, refetch: refetchUserReserves } =
    useReadContracts({
      contracts: address
        ? ROUTINE_RESERVES.map((r) => ({
            address: INK_CONTRACTS.TYDRO_POOL_DATA_PROVIDER,
            abi: TYDRO_POOL_DATA_PROVIDER_ABI,
            functionName: "getUserReserveData" as const,
            args: [r.address, address] as const,
            chainId: INK_CHAIN_ID,
          }))
        : [],
      query: { enabled: readyOnInk },
    });

  const { data: reserveRatesData, isLoading: ratesLoading } = useQuery<
    TydroReserveRateSummary[]
  >({
    queryKey: ["inkmaxxing-routine-tydro-rates"],
    staleTime: 60_000,
    queryFn: async () => {
      const res = await fetch("/api/merkl/opportunities", {
        cache: "no-store",
      });
      if (!res.ok) return [];
      const payload = (await res.json()) as MerklRatesPayload;
      return Array.isArray(payload.reserveRates) ? payload.reserveRates : [];
    },
  });

  const reserveRateByAddress = useMemo(() => {
    const map = new Map<string, TydroReserveRateSummary>();
    for (const rate of reserveRatesData ?? []) {
      map.set(rate.address.toLowerCase(), rate);
    }
    return map;
  }, [reserveRatesData]);

  const {
    data: merklProgress = null,
    isFetching: merklLoading,
    refetch: refreshMerklProgress,
  } = useQuery<WalletProgressResult | null>({
    queryKey: ["inkmaxxing-routine-merkl", address],
    enabled: Boolean(readyOnInk && address),
    queryFn: async () => {
      if (!address) return null;
      const res = await fetch(`/api/progress/${address}`, {
        cache: "no-store",
      });
      if (!res.ok) return null;
      return (await res.json()) as WalletProgressResult;
    },
  });

  const refetchAllOnChainReads = useCallback(async () => {
    await Promise.allSettled([
      refetchEth(),
      refetchGm(),
      refetchAccountData(),
      refetchOraclePrices(),
      refetchAllowance(),
      refetchWalletBalances(),
      refetchUserReserves(),
      refreshMerklProgress(),
    ]);
  }, [
    refetchEth,
    refetchGm,
    refetchAccountData,
    refetchOraclePrices,
    refetchAllowance,
    refetchWalletBalances,
    refetchUserReserves,
    refreshMerklProgress,
  ]);

  const setCardTx = useCallback((card: CardKey, next: CardTxState) => {
    setCardStates((prev) => ({ ...prev, [card]: next }));
  }, []);

  const executeCardTx = useCallback(
    async (
      card: CardKey,
      label: string,
      txPromise: () => Promise<Hex>,
      options?: {
        confirmedMessage?: string;
        onAfterSync?: () => void;
      }
    ) => {
      setCardTx(card, {
        phase: "wallet_prompt",
        label,
        message: "Confirm in wallet…",
      });

      try {
        const hash = await txPromise();

        setCardTx(card, {
          phase: "confirming",
          label,
          hash,
          message: "Confirming on Ink 57073…",
        });

        if (publicClient) {
          await publicClient.waitForTransactionReceipt({
            hash,
            confirmations: 1,
          });
        }

        setCardTx(card, {
          phase: "syncing",
          label,
          hash,
          message: "Syncing on-chain balances…",
        });

        await refetchAllOnChainReads();
        await queryClient.invalidateQueries();
        options?.onAfterSync?.();
        onActionSuccess?.();

        setCardTx(card, {
          phase: "confirmed",
          label,
          hash,
          message:
            options?.confirmedMessage ?? `${label} confirmed on Ink 57073.`,
        });

        // Quiet 1,200ms follow-up refetch to clear any 1-block-stale RPC node read
        const followUpId = window.setTimeout(() => {
          void refetchAllOnChainReads();
          void queryClient.invalidateQueries();
        }, 1200);
        followUpTimersRef.current.push(followUpId);
      } catch (err) {
        const rawMsg =
          err instanceof Error ? err.message : "Transaction rejected or failed";
        const shortMsg =
          rawMsg.split("\n")[0]?.slice(0, 120) ?? "Transaction failed";
        setCardTx(card, {
          phase: "error",
          label,
          message: shortMsg,
        });
      }
    },
    [
      onActionSuccess,
      publicClient,
      queryClient,
      refetchAllOnChainReads,
      setCardTx,
    ]
  );

  const isCardBusy = (card: CardKey): boolean => {
    const p = cardStates[card].phase;
    return p === "wallet_prompt" || p === "confirming" || p === "syncing";
  };

  const lastGmSec = lastGmRaw ? Number(lastGmRaw) : 0;
  const gmSecondsLeft =
    lastGmSec > 0
      ? Math.max(0, lastGmSec + INK_GM_COOLDOWN_SECONDS - nowSec)
      : 0;
  const canGmNow = lastGmSec === 0 || gmSecondsLeft === 0;

  const oraclePrices: readonly bigint[] = useMemo(
    () => oraclePricesData ?? [],
    [oraclePricesData]
  );
  const currentAllowance: bigint = allowanceData ?? 0n;

  const assetSnapshots = useMemo(() => {
    return ROUTINE_RESERVES.map((reserve, idx) => {
      const balEntry = walletBalancesData?.[idx];
      const urdEntry = userReservesData?.[idx];
      const walletRaw = balEntry?.status === "success" ? balEntry.result : 0n;
      const urd = urdEntry?.status === "success" ? urdEntry.result : null;
      const suppliedRaw = urd ? urd[0] : 0n;
      const priceRaw = oraclePrices[idx] ?? 0n;
      const rateInfo =
        reserveRateByAddress.get(reserve.address.toLowerCase()) ?? null;
      const onChainPriceUsd = Number(formatUnits(priceRaw, 8));
      const priceUsd =
        onChainPriceUsd > 0
          ? onChainPriceUsd
          : (rateInfo?.oraclePriceUsd ?? 0);
      const walletFormatted = Number(formatUnits(walletRaw, reserve.decimals));
      const suppliedFormatted = Number(
        formatUnits(suppliedRaw, reserve.decimals)
      );
      return {
        ...reserve,
        walletRaw,
        walletFormatted,
        walletUsd: walletFormatted * priceUsd,
        suppliedRaw,
        suppliedFormatted,
        suppliedUsd: suppliedFormatted * priceUsd,
        priceUsd,
        rateInfo,
      };
    });
  }, [walletBalancesData, userReservesData, oraclePrices, reserveRateByAddress]);

  const activeAsset =
    assetSnapshots.find((a) => a.symbol === selectedReserve.symbol) ??
    assetSnapshots[0];
  const activeRate = activeAsset?.rateInfo ?? null;
  const wethSnapshot = assetSnapshots.find((a) => a.symbol === "WETH");

  const activeMaxRaw =
    tydroMode === "supply"
      ? (activeAsset?.walletRaw ?? 0n)
      : (activeAsset?.suppliedRaw ?? 0n);

  let parsedTydroAmount = 0n;
  let tydroInputValid = false;
  if (tydroAmount.trim()) {
    try {
      const parsed = parseUnits(tydroAmount.trim(), selectedReserve.decimals);
      if (parsed > 0n) {
        parsedTydroAmount = parsed;
        tydroInputValid = true;
      }
    } catch {
      tydroInputValid = false;
    }
  }

  const exceedsTydroBalance =
    tydroInputValid && parsedTydroAmount > activeMaxRaw;

  const needsApproval =
    tydroMode === "supply" &&
    tydroInputValid &&
    parsedTydroAmount > currentAllowance;

  const debtBaseRaw = accountData ? accountData[1] : 0n;

  const healthPreview = useMemo(() => {
    if (!accountData) {
      return {
        current: "—",
        projected: "—",
        gaugePct: 100,
        liquidationRisk: false,
      };
    }
    const [collateralBase, debtBase, , liqThresholdBps, , hfRaw] = accountData;
    if (debtBase === 0n) {
      return {
        current: "INFINITE",
        projected: "INFINITE",
        gaugePct: 100,
        liquidationRisk: false,
      };
    }
    const currentHf = Number(formatUnits(hfRaw, 18));
    const collateralUsd = Number(formatUnits(collateralBase, 8));
    const debtUsd = Number(formatUnits(debtBase, 8));
    const liqRatio =
      Number(liqThresholdBps) > 0 ? Number(liqThresholdBps) / 10_000 : 0.78;
    const inputNum = Number(tydroAmount) || 0;
    const deltaUsd =
      inputNum > 0 && activeAsset ? inputNum * activeAsset.priceUsd : 0;

    const nextCollateralUsd =
      tydroMode === "supply"
        ? collateralUsd + deltaUsd
        : Math.max(0, collateralUsd - deltaUsd);
    const projectedHf =
      debtUsd > 0 ? (nextCollateralUsd * liqRatio) / debtUsd : currentHf;

    const effectiveProjected =
      tydroMode === "supply"
        ? Math.max(currentHf, projectedHf)
        : Math.min(currentHf, projectedHf);

    const clampedGauge = Math.max(
      8,
      Math.min(100, Math.round((Math.min(effectiveProjected, 3.0) / 3.0) * 100))
    );

    return {
      current: Number.isFinite(currentHf) ? currentHf.toFixed(2) : "INFINITE",
      projected: Number.isFinite(effectiveProjected)
        ? effectiveProjected.toFixed(2)
        : "INFINITE",
      gaugePct: clampedGauge,
      liquidationRisk:
        tydroMode === "withdraw" &&
        deltaUsd > 0 &&
        Number.isFinite(effectiveProjected) &&
        effectiveProjected < 1.15,
    };
  }, [accountData, tydroAmount, activeAsset, tydroMode]);

  const handleQuickFillTydro = (pct: number) => {
    if (!readyOnInk || activeMaxRaw <= 0n) return;
    if (pct === 100) {
      setTydroAmount(formatUnits(activeMaxRaw, selectedReserve.decimals));
      setWithdrawIsMax(tydroMode === "withdraw");
    } else {
      const slice = (activeMaxRaw * BigInt(pct)) / 100n;
      setTydroAmount(formatExactQuickAmount(slice, selectedReserve.decimals));
      setWithdrawIsMax(false);
    }
  };

  const handleQuickFillWrap = (pct: number) => {
    if (!readyOnInk) return;
    const rawBal =
      wrapMode === "wrap"
        ? (nativeEthBal?.value ?? 0n)
        : (wethSnapshot?.walletRaw ?? 0n);
    if (rawBal <= 0n) return;

    if (pct === 100) {
      if (wrapMode === "wrap") {
        const safeMax =
          rawBal > ETH_GAS_BUFFER_WEI ? rawBal - ETH_GAS_BUFFER_WEI : 0n;
        setWrapAmount(formatExactQuickAmount(safeMax, 18));
      } else {
        setWrapAmount(formatUnits(rawBal, 18));
      }
    } else {
      const base =
        wrapMode === "wrap" && rawBal > ETH_GAS_BUFFER_WEI
          ? rawBal - ETH_GAS_BUFFER_WEI
          : rawBal;
      const slice = (base * BigInt(pct)) / 100n;
      setWrapAmount(formatExactQuickAmount(slice, 18));
    }
  };

  const handleGm = () => {
    void executeCardTx("gm", "Daily Ink GM", () =>
      writeContractAsync({
        address: INK_CONTRACTS.INK_GM,
        abi: INK_GM_ABI,
        functionName: "gm",
        chainId: INK_CHAIN_ID,
      })
    );
  };

  const handleTydroAction = () => {
    if (!address || !tydroInputValid || exceedsTydroBalance) return;

    if (tydroMode === "withdraw") {
      const withdrawArg =
        withdrawIsMax && debtBaseRaw === 0n ? maxUint256 : parsedTydroAmount;
      void executeCardTx(
        "tydro",
        `Withdraw ${tydroAmount} ${selectedReserve.symbol}`,
        () =>
          writeContractAsync({
            address: INK_CONTRACTS.TYDRO_POOL,
            abi: TYDRO_POOL_ABI,
            functionName: "withdraw",
            args: [selectedReserve.address, withdrawArg, address],
            chainId: INK_CHAIN_ID,
          }),
        {
          confirmedMessage: `Withdrew ${tydroAmount} ${selectedReserve.symbol} from Tydro.`,
          onAfterSync: () => {
            setTydroAmount("");
            setWithdrawIsMax(false);
          },
        }
      );
      return;
    }

    if (needsApproval) {
      const approveArg =
        approvalMode === "unlimited" ? maxUint256 : parsedTydroAmount;
      void executeCardTx(
        "tydro",
        `Approve ${selectedReserve.symbol}`,
        () =>
          writeContractAsync({
            address: selectedReserve.address,
            abi: ERC20_ABI,
            functionName: "approve",
            args: [INK_CONTRACTS.TYDRO_POOL, approveArg],
            chainId: INK_CHAIN_ID,
          }),
        {
          confirmedMessage: `Approved ${selectedReserve.symbol} — click Supply to deposit.`,
          onAfterSync: () => {
            setJustApprovedSymbol(selectedReserve.symbol);
          },
        }
      );
    } else {
      void executeCardTx(
        "tydro",
        `Supply ${tydroAmount} ${selectedReserve.symbol}`,
        () =>
          writeContractAsync({
            address: INK_CONTRACTS.TYDRO_POOL,
            abi: TYDRO_POOL_ABI,
            functionName: "supply",
            args: [selectedReserve.address, parsedTydroAmount, address, 0],
            chainId: INK_CHAIN_ID,
          }),
        {
          confirmedMessage: `Supplied ${tydroAmount} ${selectedReserve.symbol} to Tydro.`,
          onAfterSync: () => {
            setTydroAmount("");
            setJustApprovedSymbol(null);
          },
        }
      );
    }
  };

  const handleWrapOrUnwrap = () => {
    const trimmed = wrapAmount.trim();
    if (!trimmed) return;
    let wei = 0n;
    try {
      wei = parseEther(trimmed);
    } catch {
      return;
    }
    if (wei <= 0n) return;

    if (wrapMode === "wrap") {
      void executeCardTx(
        "wrap",
        `Wrap ${trimmed} ETH → WETH`,
        () =>
          writeContractAsync({
            address: WETH_ADDRESS,
            abi: WETH_ABI,
            functionName: "deposit",
            value: wei,
            chainId: INK_CHAIN_ID,
          }),
        {
          confirmedMessage: `Wrapped ${trimmed} ETH → WETH on Ink 57073.`,
          onAfterSync: () => setWrapAmount(""),
        }
      );
    } else {
      void executeCardTx(
        "wrap",
        `Unwrap ${trimmed} WETH → ETH`,
        () =>
          writeContractAsync({
            address: WETH_ADDRESS,
            abi: WETH_ABI,
            functionName: "withdraw",
            args: [wei],
            chainId: INK_CHAIN_ID,
          }),
        {
          confirmedMessage: `Unwrapped ${trimmed} WETH → ETH on Ink 57073.`,
          onAfterSync: () => setWrapAmount(""),
        }
      );
    }
  };

  const handleMerklClaim = () => {
    const payload = merklProgress?.activityReport.merkl.claimPayload;
    if (!payload || payload.tokens.length === 0) return;

    void executeCardTx(
      "merkl",
      "Claim Merkl ERC-20 Rewards",
      () =>
        writeContractAsync({
          address: INK_CONTRACTS.MERKL_DISTRIBUTOR,
          abi: MERKL_DISTRIBUTOR_ABI,
          functionName: "claim",
          args: [
            payload.users,
            payload.tokens,
            payload.amounts.map((a) => BigInt(a)),
            payload.proofs,
          ],
          chainId: INK_CHAIN_ID,
        }),
      {
        confirmedMessage: "Merkl ERC-20 rewards claimed directly to your wallet.",
      }
    );
  };

  const highlightClass = (key: RoutineFocus) =>
    initialFocus === key
      ? "ring-1 ring-[#A486EE]/70 border-[#A486EE]/60"
      : "";

  const merklSummary = merklProgress?.activityReport.merkl;
  const claimableCount = merklSummary?.claimPayload.tokens.length ?? 0;

  return (
    <div className="space-y-5">
      {/* Status Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#C4B0F8]/15 bg-[#111019] px-5 py-3.5 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#3df57b]/35 bg-[#0f1b15] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#3df57b]">
            <ShieldCheck className="h-3.5 w-3.5" />
            NON-CUSTODIAL · 0% PLATFORM FEE
          </span>
          <span className="text-[#c8c4d8]">
            All transactions sign locally via your connected wallet on Ink
            Mainnet (57073) with automatic balance sync.
          </span>
        </div>

        {compact && (
          <Link
            href="/routine"
            className="glass-circle inline-flex items-center gap-1.5 px-3.5 py-1.5 font-mono text-xs text-white"
          >
            <span>Open Dedicated /routine</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>

      {/* Disconnected / Wrong Network */}
      {mounted && !isConnected && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#7C5CD6]/40 bg-[#151224] px-5 py-3.5 text-xs text-[#E8DEFF]">
          <div className="flex items-center gap-2.5">
            <Wallet className="h-4 w-4 text-[#CBB8F9]" />
            <span>
              Connect your wallet to sign verified Ink 57073 actions directly.
            </span>
          </div>
          <button
            type="button"
            disabled={isConnecting}
            onClick={openWalletModal}
            className="pill-cta-white inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] px-4 py-1.5 font-mono text-xs font-bold uppercase tracking-wider disabled:opacity-50"
          >
            <Wallet className="h-3.5 w-3.5" />
            <span>{isConnecting ? "Connecting…" : "Connect Wallet"}</span>
          </button>
        </div>
      )}

      {mounted && isWrongChain && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#ff6b4a]/45 bg-[#1d1113] px-5 py-3.5 text-xs text-[#ffd1c5]">
          <span>
            Connected to chain ID {chainId}. Switch to Ink Mainnet (57073) to
            execute.
          </span>
          <button
            type="button"
            disabled={isSwitching}
            onClick={() => switchChain({ chainId: INK_CHAIN_ID })}
            className="pill-cta-white cursor-pointer px-4 py-1.5 font-mono text-xs font-bold uppercase tracking-wider"
          >
            {isSwitching ? "Switching…" : "Switch to Ink 57073"}
          </button>
        </div>
      )}

      {/* Widescreen 2x2 Execution Deck */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* 01 · Daily Ink GM */}
        <div id="gm" className="scroll-mt-28">
          <InteractiveGlowCard
            className={`h-full rounded-[4px] p-6 sm:p-7 ${highlightClass("gm")}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-widest text-[#CBB8F9]">
                  01 · DAILY RITUAL
                </p>
                <DecodeText
                  as="h3"
                  text="DAILY INK *GM*"
                  className="mt-1 font-display text-xl font-bold text-white"
                />
                <p className="mt-1 text-xs text-[#9a96ad]">
                  Verified <code className="font-mono text-white/85">gm()</code>{" "}
                  on{" "}
                  <code className="font-mono text-white/75">0x9F50…2d3F</code> ·
                  0 ETH protocol fee.
                </p>
              </div>

              <span
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-[2px] px-3 py-1.5 font-mono text-[11px] font-semibold ${
                  !readyOnInk
                    ? "border border-white/12 bg-[#0C0B12] text-[#c4c0d4]"
                    : canGmNow
                      ? "border border-[#3df57b]/40 bg-[#0f1b15] text-[#3df57b]"
                      : "border border-[#7C5CD6]/45 bg-[#171326] text-[#CBB8F9]"
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                {!readyOnInk
                  ? "CONNECT WALLET"
                  : canGmNow
                    ? "READY NOW"
                    : formatCountdown(gmSecondsLeft)}
              </span>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-4">
              <div className="font-mono text-xs text-[#9a96ad]">
                {readyOnInk && lastGmSec > 0
                  ? `Last GM: ${new Date(lastGmSec * 1000).toLocaleString()}`
                  : "86,400s cooldown verified on-chain"}
              </div>
              <button
                type="button"
                disabled={!readyOnInk || !canGmNow || isCardBusy("gm")}
                onClick={handleGm}
                className="pill-cta-white inline-flex cursor-pointer items-center gap-2 px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isCardBusy("gm") ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Flame className="h-3.5 w-3.5" />
                )}
                <span>
                  {isCardBusy("gm")
                    ? cardStates.gm.phase === "wallet_prompt"
                      ? "Confirm in wallet…"
                      : cardStates.gm.phase === "syncing"
                        ? "Syncing…"
                        : "Confirming…"
                    : canGmNow
                      ? "Sign gm() Now"
                      : "On 24h Cooldown"}
                </span>
              </button>
            </div>

            <CardTxStatusBanner state={cardStates.gm} />
          </InteractiveGlowCard>
        </div>

        {/* 02 · Tydro Collateral (Supply | Withdraw) */}
        <div id="supply" className="scroll-mt-28">
          <InteractiveGlowCard
            className={`h-full rounded-[4px] p-6 sm:p-7 ${highlightClass("supply")}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-widest text-[#3df57b]">
                  02 · TYDRO COLLATERAL
                </p>
                <DecodeText
                  as="h3"
                  text={
                    tydroMode === "supply"
                      ? "TYDRO *SUPPLY*"
                      : "TYDRO *WITHDRAW*"
                  }
                  className="mt-1 font-display text-xl font-bold text-white"
                />
                <p className="mt-1 text-xs text-[#9a96ad]">
                  {tydroMode === "supply" ? (
                    <>
                      Supply to Tydro Pool (
                      <code className="font-mono text-white/75">
                        0x2816…FEbA
                      </code>
                      ) for live APY + TydroInkPoints.
                    </>
                  ) : (
                    <>
                      Withdraw supplied reserves directly from Tydro Pool (
                      <code className="font-mono text-white/75">
                        0x2816…FEbA
                      </code>
                      ) with zero approval needed.
                    </>
                  )}
                </p>
              </div>

              <div className="flex flex-col items-end gap-2">
                {/* Supply | Withdraw Segmented Mode Toggle */}
                <div className="inline-flex rounded-[3px] border border-white/12 bg-[#0B0A10] p-0.5 font-mono text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      setTydroMode("supply");
                      setTydroAmount("");
                      setWithdrawIsMax(false);
                    }}
                    className={`cursor-pointer rounded-[2px] px-3 py-1 uppercase tracking-wider transition ${
                      tydroMode === "supply"
                        ? "bg-[#FFFFFF] font-bold text-[#0B0A10]"
                        : "text-[#c4c0d4] hover:text-white"
                    }`}
                  >
                    Supply
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTydroMode("withdraw");
                      setTydroAmount("");
                      setWithdrawIsMax(false);
                      setJustApprovedSymbol(null);
                    }}
                    className={`cursor-pointer rounded-[2px] px-3 py-1 uppercase tracking-wider transition ${
                      tydroMode === "withdraw"
                        ? "bg-[#A486EE] font-bold text-[#0B0A10]"
                        : "text-[#c4c0d4] hover:text-white"
                    }`}
                  >
                    Withdraw
                  </button>
                </div>

                {/* Projected Health Factor Box */}
                <div className="recessed-cell min-w-[152px] rounded-[3px] px-3 py-1.5 text-right font-mono text-[11px]">
                  <div className="text-[9.5px] uppercase tracking-wider text-[#9a96ad]">
                    PROJECTED HF
                  </div>
                  <div
                    className={`mt-0.5 font-semibold ${
                      healthPreview.liquidationRisk
                        ? "text-[#ff6b4a]"
                        : "text-[#3df57b]"
                    }`}
                  >
                    {healthPreview.current} → {healthPreview.projected}
                  </div>
                  <div className="mt-1 h-1 w-full overflow-hidden bg-white/10">
                    <div
                      className={`h-full transition-all duration-300 ${
                        healthPreview.liquidationRisk
                          ? "bg-[#ff6b4a]"
                          : "bg-gradient-to-r from-[#ff6b4a] via-[#3df57b] to-[#3b82f6]"
                      }`}
                      style={{ width: `${healthPreview.gaugePct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Segmented Asset Selector Bar */}
            <div className="mt-4 flex flex-wrap gap-1 rounded-[3px] border border-white/10 bg-[#0B0A10] p-1">
              {assetSnapshots.map((asset) => {
                const selected = asset.symbol === selectedReserve.symbol;
                const rate = asset.rateInfo;
                const pillRateLabel = ratesLoading
                  ? "…"
                  : rate && rate.totalSupplyApyPct > 0
                    ? `${rate.totalSupplyApyPct.toFixed(2)}%`
                    : asset.isKbtcBoost
                      ? "+25% S2"
                      : rate?.isTydroInkPoints
                        ? "Pts"
                        : null;

                return (
                  <button
                    key={asset.symbol}
                    type="button"
                    onClick={() => {
                      setManualSymbol(asset.symbol);
                      setTydroAmount("");
                      setWithdrawIsMax(false);
                      setJustApprovedSymbol(null);
                    }}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[2px] px-2.5 py-1.5 font-mono text-[11px] transition ${
                      selected
                        ? "bg-[#FFFFFF] font-bold text-[#0B0A10]"
                        : "bg-[#151320] text-[#c8c4d8] hover:bg-[#1d1a2c] hover:text-white"
                    }`}
                  >
                    <span>
                      {asset.symbol}
                      {asset.isKbtcBoost ? " +25%" : ""}
                    </span>
                    {pillRateLabel && (
                      <span
                        className={`rounded-[2px] px-1.5 py-0.5 text-[9.5px] font-semibold ${
                          selected
                            ? "bg-[#0B0A10]/12 text-[#0B0A10]"
                            : rate && rate.totalSupplyApyPct > 0
                              ? "bg-[#0f1b15] text-[#3df57b]"
                              : "bg-[#1b162d] text-[#CBB8F9]"
                        }`}
                      >
                        {pillRateLabel}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Selected Reserve Live Telemetry Strip */}
            <div className="recessed-cell mt-3.5 grid grid-cols-3 divide-x divide-white/8 rounded-[3px] p-3 font-mono">
              <div className="pr-2">
                <div className="text-[9.5px] uppercase tracking-wider text-[#9a96ad]">
                  SUPPLY APY
                </div>
                <div className="mt-0.5 text-sm font-bold text-white">
                  {ratesLoading
                    ? "…"
                    : activeRate
                      ? `${activeRate.supplyApyPct.toFixed(2)}%`
                      : "—"}
                </div>
              </div>

              <div className="px-2.5">
                <div className="text-[9.5px] uppercase tracking-wider text-[#9a96ad]">
                  {activeRate && activeRate.merklSupplyAprPct > 0
                    ? "MERKL BOOST"
                    : "INCENTIVE"}
                </div>
                <div className="mt-0.5 truncate text-xs font-semibold text-[#CBB8F9]">
                  {ratesLoading
                    ? "…"
                    : activeRate && activeRate.merklSupplyAprPct > 0
                      ? `+${activeRate.merklSupplyAprPct.toFixed(2)}% APR`
                      : activeRate?.isKbtcBoost
                        ? "25% kBTC S2 Boost"
                        : activeRate?.incentiveLabel ??
                          (activeRate?.isTydroInkPoints
                            ? "TydroInkPoints Active"
                            : "Native Tydro APY")}
                </div>
              </div>

              <div className="pl-2.5 text-right">
                <div className="text-[9.5px] uppercase tracking-wider text-[#9a96ad]">
                  TOTAL SUPPLY
                </div>
                <div
                  className={`mt-0.5 text-sm font-bold ${
                    activeRate && activeRate.totalSupplyApyPct > 0
                      ? "text-[#3df57b]"
                      : "text-[#CBB8F9]"
                  }`}
                >
                  {ratesLoading
                    ? "…"
                    : activeRate && activeRate.totalSupplyApyPct > 0
                      ? `${activeRate.totalSupplyApyPct.toFixed(2)}%`
                      : activeRate?.isKbtcBoost
                        ? "+25% Boost"
                        : activeRate?.isTydroInkPoints
                          ? "Points Live"
                          : "0.00%"}
                </div>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {/* Balances + Quick-Fill Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-[#9a96ad]">
                <span>
                  Wallet:{" "}
                  <strong className="text-white">
                    <OdometerNumber
                      value={
                        activeAsset
                          ? activeAsset.walletFormatted.toFixed(5)
                          : "0.00000"
                      }
                    />{" "}
                    {selectedReserve.symbol}
                  </strong>
                  {activeAsset && activeAsset.priceUsd > 0 && (
                    <span className="ml-1.5 text-[11px] text-[#9a96ad]">
                      ({formatUsdCompact(activeAsset.walletUsd)})
                    </span>
                  )}
                </span>
                <span>
                  Supplied:{" "}
                  <strong className="text-[#CBB8F9]">
                    <OdometerNumber
                      value={
                        activeAsset
                          ? activeAsset.suppliedFormatted.toFixed(5)
                          : "0.00000"
                      }
                    />{" "}
                    {selectedReserve.symbol}
                  </strong>
                  {activeAsset && activeAsset.priceUsd > 0 && (
                    <span className="ml-1.5 text-[11px] text-[#9a96ad]">
                      ({formatUsdCompact(activeAsset.suppliedUsd)})
                    </span>
                  )}
                </span>
              </div>

              {/* 2-Step Approve -> Supply Indicator */}
              {tydroMode === "supply" && needsApproval && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[3px] border border-[#7C5CD6]/40 bg-[#151224] px-3 py-2 font-mono text-[10.5px]">
                  <div className="flex items-center gap-2 text-[#E8DEFF]">
                    <span className="rounded-[2px] bg-[#A486EE] px-1.5 py-0.5 font-bold text-[#0B0A10]">
                      STEP 1/2: APPROVE
                    </span>
                    <span className="text-[#9a96ad]">→</span>
                    <span className="text-[#9a96ad]">STEP 2/2: SUPPLY</span>
                  </div>
                  <div className="inline-flex rounded-[2px] border border-white/12 bg-[#0B0A10] p-0.5 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setApprovalMode("exact")}
                      className={`cursor-pointer rounded-[1px] px-2 py-0.5 ${
                        approvalMode === "exact"
                          ? "bg-[#FFFFFF] font-semibold text-[#0B0A10]"
                          : "text-[#9a96ad] hover:text-white"
                      }`}
                    >
                      Exact
                    </button>
                    <button
                      type="button"
                      onClick={() => setApprovalMode("unlimited")}
                      className={`cursor-pointer rounded-[1px] px-2 py-0.5 ${
                        approvalMode === "unlimited"
                          ? "bg-[#FFFFFF] font-semibold text-[#0B0A10]"
                          : "text-[#9a96ad] hover:text-white"
                      }`}
                    >
                      Unlimited
                    </button>
                  </div>
                </div>
              )}

              {tydroMode === "supply" &&
                !needsApproval &&
                tydroInputValid &&
                justApprovedSymbol === selectedReserve.symbol && (
                  <div className="flex items-center gap-2 rounded-[3px] border border-[#3df57b]/40 bg-[#0f1b15] px-3 py-1.5 font-mono text-[11px] text-[#3df57b]">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Approved — click Supply {selectedReserve.symbol} to
                      deposit.
                    </span>
                  </div>
                )}

              {/* Withdraw Liquidation Warning */}
              {healthPreview.liquidationRisk && (
                <div className="flex items-center gap-2 rounded-[3px] border border-[#ff6b4a]/50 bg-[#1d1113] px-3 py-2 font-mono text-[11px] text-[#ffd1c5]">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#ff6b4a]" />
                  <span>
                    Withdrawal would put Health Factor near liquidation (
                    {healthPreview.projected}).
                  </span>
                </div>
              )}

              {/* Quick-Fill Bar */}
              <div className="flex items-center justify-between gap-2 font-mono text-[10.5px]">
                <span className="uppercase tracking-wider text-[#9a96ad]">
                  {tydroMode === "supply"
                    ? "Quick-fill wallet:"
                    : "Quick-fill supplied:"}
                </span>
                <div className="flex items-center gap-1">
                  {QUICK_FILL_PCTS.map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      disabled={!readyOnInk || activeMaxRaw <= 0n}
                      onClick={() => handleQuickFillTydro(pct)}
                      className="cursor-pointer rounded-[2px] border border-white/12 bg-[#151320] px-2 py-1 text-[10px] font-semibold text-[#CBB8F9] transition hover:border-[#A486EE]/60 hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      {pct === 100 ? "MAX" : `${pct}%`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  value={tydroAmount}
                  onChange={(e) => {
                    setTydroAmount(e.target.value);
                    setWithdrawIsMax(false);
                  }}
                  placeholder={
                    tydroMode === "supply"
                      ? `Supply amount (${selectedReserve.symbol})`
                      : `Withdraw amount (${selectedReserve.symbol})`
                  }
                  className="recessed-cell flex-1 rounded-[3px] px-3.5 py-2.5 font-mono text-xs text-white outline-none focus:border-[#A486EE]"
                />
                <button
                  type="button"
                  disabled={
                    !readyOnInk ||
                    !tydroInputValid ||
                    exceedsTydroBalance ||
                    isCardBusy("tydro")
                  }
                  onClick={handleTydroAction}
                  className="pill-cta-white inline-flex shrink-0 cursor-pointer items-center gap-1.5 px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {isCardBusy("tydro") ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Coins className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {isCardBusy("tydro")
                      ? cardStates.tydro.phase === "wallet_prompt"
                        ? "Confirm…"
                        : cardStates.tydro.phase === "syncing"
                          ? "Syncing…"
                          : "Confirming…"
                      : tydroMode === "withdraw"
                        ? `Withdraw ${selectedReserve.symbol}`
                        : needsApproval
                          ? `Approve ${selectedReserve.symbol}`
                          : `Supply ${selectedReserve.symbol}`}
                  </span>
                </button>
              </div>
            </div>

            <CardTxStatusBanner state={cardStates.tydro} />
          </InteractiveGlowCard>
        </div>

        {/* 03 · Merkl Rewards Claim */}
        <div id="claim" className="scroll-mt-28">
          <InteractiveGlowCard
            className={`h-full rounded-[4px] p-6 sm:p-7 ${highlightClass("claim")}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-widest text-[#ff5fa2]">
                  03 · MERKL DISTRIBUTOR
                </p>
                <DecodeText
                  as="h3"
                  text="MERKL *REWARDS*"
                  className="mt-1 font-display text-xl font-bold text-white"
                />
                <p className="mt-1 text-xs text-[#9a96ad]">
                  Live proofs from Merkl v4 targeting{" "}
                  <code className="font-mono text-white/75">0x3Ef3…d9Ae</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void refreshMerklProgress()}
                disabled={!readyOnInk || merklLoading}
                aria-label="Refresh Merkl rewards"
                className="glass-circle flex h-9 w-9 cursor-pointer items-center justify-center text-white/85 disabled:opacity-40"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${merklLoading ? "animate-spin" : ""}`}
                />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="recessed-cell rounded-[3px] p-4">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#9a96ad]">
                  TYDROINKPOINTS
                </div>
                <div className="mt-1 font-mono text-2xl font-bold text-white">
                  {merklSummary ? (
                    <OdometerNumber value={merklSummary.pointsDisplay} />
                  ) : (
                    "—"
                  )}
                </div>
                <div className="mt-1 text-[11px] text-[#9a96ad]">
                  Pre-TGE points accrue automatically
                </div>
              </div>
              <div className="recessed-cell rounded-[3px] p-4">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#9a96ad]">
                  CLAIMABLE ERC-20
                </div>
                <div className="mt-1 font-mono text-2xl font-bold text-[#3df57b]">
                  {merklSummary ? (
                    <OdometerNumber
                      value={`$${merklSummary.totalClaimableUsd.toFixed(2)}`}
                    />
                  ) : (
                    "—"
                  )}
                </div>
                <div className="mt-1 text-[11px] text-[#9a96ad]">
                  {claimableCount} verified proof(s)
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-4">
              <span className="text-xs text-[#9a96ad]">
                {claimableCount > 0
                  ? "Verified Merkle proofs ready for 1-click claim."
                  : "No liquid ERC-20 proofs pending — TydroInkPoints require no claim tx yet."}
              </span>
              <button
                type="button"
                disabled={
                  !readyOnInk || claimableCount === 0 || isCardBusy("merkl")
                }
                onClick={handleMerklClaim}
                className="pill-cta-white inline-flex cursor-pointer items-center gap-1.5 px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isCardBusy("merkl") ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>
                  {isCardBusy("merkl")
                    ? cardStates.merkl.phase === "wallet_prompt"
                      ? "Confirm…"
                      : cardStates.merkl.phase === "syncing"
                        ? "Syncing…"
                        : "Confirming…"
                    : claimableCount > 0
                      ? `Claim (${claimableCount})`
                      : "Nothing to Claim"}
                </span>
              </button>
            </div>

            <CardTxStatusBanner state={cardStates.merkl} />
          </InteractiveGlowCard>
        </div>

        {/* 04 · WETH Wrap/Unwrap + Verified Ink DEX Launcher */}
        <div id="swap" className="scroll-mt-28">
          <InteractiveGlowCard
            className={`h-full rounded-[4px] p-6 sm:p-7 ${highlightClass("swap")}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-widest text-[#3b82f6]">
                  04 · WRAP & SWAP DIVERSITY
                </p>
                <DecodeText
                  as="h3"
                  text="WETH & *DEX LAUNCHER*"
                  className="mt-1 font-display text-xl font-bold text-white"
                />
                <p className="mt-1 text-xs text-[#9a96ad]">
                  Direct Ink WETH (
                  <code className="font-mono text-white/75">0x4200…0006</code>)
                  wrap + verified Ink DEX routes.
                </p>
              </div>
              <div className="inline-flex rounded-[3px] border border-white/12 bg-[#0B0A10] p-0.5 font-mono text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    setWrapMode("wrap");
                    setWrapAmount("");
                  }}
                  className={`cursor-pointer rounded-[2px] px-3 py-1 uppercase tracking-wider ${
                    wrapMode === "wrap"
                      ? "bg-[#FFFFFF] font-bold text-[#0B0A10]"
                      : "text-[#c4c0d4] hover:text-white"
                  }`}
                >
                  Wrap
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWrapMode("unwrap");
                    setWrapAmount("");
                  }}
                  className={`cursor-pointer rounded-[2px] px-3 py-1 uppercase tracking-wider ${
                    wrapMode === "unwrap"
                      ? "bg-[#A486EE] font-bold text-[#0B0A10]"
                      : "text-[#c4c0d4] hover:text-white"
                  }`}
                >
                  Unwrap
                </button>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              <div className="flex items-center justify-between font-mono text-xs text-[#9a96ad]">
                <span>
                  ETH:{" "}
                  <strong className="text-white">
                    <OdometerNumber
                      value={
                        nativeEthBal
                          ? Number(formatEther(nativeEthBal.value)).toFixed(4)
                          : "0.0000"
                      }
                    />
                  </strong>
                </span>
                <span>
                  WETH:{" "}
                  <strong className="text-white">
                    <OdometerNumber
                      value={
                        wethSnapshot
                          ? wethSnapshot.walletFormatted.toFixed(4)
                          : "0.0000"
                      }
                    />
                  </strong>
                </span>
              </div>

              {/* Quick-Fill Bar */}
              <div className="flex items-center justify-between gap-2 font-mono text-[10.5px]">
                <span className="text-[#9a96ad]">
                  {wrapMode === "wrap"
                    ? "MAX keeps 0.0005 ETH gas buffer"
                    : "Quick-fill WETH:"}
                </span>
                <div className="flex items-center gap-1">
                  {QUICK_FILL_PCTS.map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      disabled={
                        !readyOnInk ||
                        (wrapMode === "wrap"
                          ? (nativeEthBal?.value ?? 0n) <= 0n
                          : (wethSnapshot?.walletRaw ?? 0n) <= 0n)
                      }
                      onClick={() => handleQuickFillWrap(pct)}
                      className="cursor-pointer rounded-[2px] border border-white/12 bg-[#151320] px-2 py-1 text-[10px] font-semibold text-[#CBB8F9] transition hover:border-[#A486EE]/60 hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      {pct === 100 ? "MAX" : `${pct}%`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  value={wrapAmount}
                  onChange={(e) => setWrapAmount(e.target.value)}
                  placeholder={
                    wrapMode === "wrap"
                      ? "ETH amount to wrap"
                      : "WETH amount to unwrap"
                  }
                  className="recessed-cell flex-1 rounded-[3px] px-3.5 py-2.5 font-mono text-xs text-white outline-none focus:border-[#A486EE]"
                />
                <button
                  type="button"
                  disabled={
                    !readyOnInk || !wrapAmount.trim() || isCardBusy("wrap")
                  }
                  onClick={handleWrapOrUnwrap}
                  className="pill-cta-white inline-flex shrink-0 cursor-pointer items-center gap-1.5 px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {isCardBusy("wrap") && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>
                    {isCardBusy("wrap")
                      ? cardStates.wrap.phase === "wallet_prompt"
                        ? "Confirm…"
                        : cardStates.wrap.phase === "syncing"
                          ? "Syncing…"
                          : "Confirming…"
                      : wrapMode === "wrap"
                        ? "Wrap ETH"
                        : "Unwrap WETH"}
                  </span>
                </button>
              </div>
            </div>

            <CardTxStatusBanner state={cardStates.wrap} />

            <div className="mt-5 border-t border-white/8 pt-3.5">
              <div className="mb-2 font-mono text-[10px] uppercase tracking-wider text-[#9a96ad]">
                Verified Ink 57073 DEX Deep Links (0% INKMAXXING Fee)
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href={`https://app.uniswap.org/swap?chain=ink&outputCurrency=${KBTC_ADDRESS}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-[3px] border border-[#ff6b4a]/40 bg-[#1d1113] px-3 py-1.5 font-mono text-[11px] text-[#ffd4c8] transition hover:border-[#ff6b4a]"
                >
                  Uniswap → kBTC (+25%)
                  <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href={`https://app.uniswap.org/swap?chain=ink&outputCurrency=${USDC_ADDRESS}`}
                  target="_blank"
                  rel="noreferrer"
                  className="glass-circle inline-flex items-center gap-1 px-3 py-1.5 font-mono text-[11px] text-[#e4e4ee]"
                >
                  Uniswap → USDC
                  <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href={`https://velodrome.finance/swap?from=eth&to=${USDT0_ADDRESS}&chain0=57073&chain1=57073`}
                  target="_blank"
                  rel="noreferrer"
                  className="glass-circle inline-flex items-center gap-1 px-3 py-1.5 font-mono text-[11px] text-[#e4e4ee]"
                >
                  Velodrome → USD₮0
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </InteractiveGlowCard>
        </div>
      </div>
    </div>
  );
}
