"use client";

import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  Bell,
  Calculator,
  Database,
  ExternalLink,
  Lock,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { formatUnits, isAddress } from "viem";
import { useAccount, useReadContract } from "wagmi";
import { useWalletConnectModal } from "@/components/chrome/WalletConnectModal";
import { DecodeText } from "@/components/motion/DecodeText";
import { InteractiveGlowCard } from "@/components/motion/InteractiveGlowCard";
import { OdometerNumber } from "@/components/motion/OdometerNumber";
import { ERC20_ABI } from "@/lib/ink/abis";
import {
  explorerAddressUrl,
  INK_CHAIN_ID,
  INKMAXXING_DISCLAIMER,
} from "@/lib/ink/constants";
import { getTierByLevel } from "@/lib/ink/tiers";
import type { WalletProgressResult } from "@/lib/ink/types";

interface ChainStatusData {
  maxxAccessMode: "pre_tge_open" | "token_gated";
  dbConfigured: boolean;
  blockNumber: number | null;
}

interface WatchlistRow {
  id: string;
  ownerAddress: string;
  trackedAddress: string;
  label: string;
  lastScore: number | null;
  lastBlockNumber: number | null;
  createdAt: string;
}

const MAXX_TOKEN_RAW = process.env.NEXT_PUBLIC_MAXX_TOKEN?.trim() ?? "";
const MAXX_TOKEN_ADDRESS = isAddress(MAXX_TOKEN_RAW) ? MAXX_TOKEN_RAW : null;

export function WatchlistExperience() {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const { address: connectedAddress, isConnected } = useAccount();
  const { openWalletModal, isConnecting } = useWalletConnectModal();

  const [chainStatus, setChainStatus] = useState<ChainStatusData | null>(null);
  const [ownerInput, setOwnerInput] = useState<string>("");
  const [trackedInput, setTrackedInput] = useState<string>("");
  const [labelInput, setLabelInput] = useState<string>("");

  const [mutationLoading, setMutationLoading] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [dbUnavailable, setDbUnavailable] = useState(false);

  // Pro-rata TGE Allocation Simulator state
  const [simUserPoints, setSimUserPoints] = useState<string>("2500");
  const [simKbtcBoost, setSimKbtcBoost] = useState<boolean>(true);
  const [simPoolUsdM, setSimPoolUsdM] = useState<number>(150);
  const [simTotalEcoPointsM, setSimTotalEcoPointsM] = useState<number>(250);
  const [simDaysRemaining, setSimDaysRemaining] = useState<number>(90);
  const [simDailyPointsRate, setSimDailyPointsRate] = useState<string>("50");
  const [seededFromWallet, setSeededFromWallet] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/chain-status", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: ChainStatusData) => {
        setChainStatus(data);
        if (!data.dbConfigured) setDbUnavailable(true);
      })
      .catch(() => undefined);
  }, []);

  const activeOwner =
    ownerInput.trim() ||
    (mounted && isConnected && connectedAddress ? connectedAddress : "");

  useEffect(() => {
    if (!mounted || !isConnected || !connectedAddress) return;
    if (seededFromWallet === connectedAddress) return;

    let active = true;
    fetch(`/api/progress/${connectedAddress}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: WalletProgressResult | null) => {
        if (!active || !data) return;
        if (data.activityReport.merkl.totalPointsFormatted > 0) {
          setSimUserPoints(
            data.activityReport.merkl.totalPointsFormatted.toFixed(2)
          );
        }
        setSimKbtcBoost(data.activityReport.tydro.kbtcBoost.active);
        setSeededFromWallet(connectedAddress);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [mounted, isConnected, connectedAddress, seededFromWallet]);

  const { data: maxxRawBalance } = useReadContract({
    address: MAXX_TOKEN_ADDRESS ?? undefined,
    abi: ERC20_ABI,
    functionName: "balanceOf",
    args: connectedAddress ? [connectedAddress] : undefined,
    chainId: INK_CHAIN_ID,
    query: {
      enabled: Boolean(mounted && MAXX_TOKEN_ADDRESS && connectedAddress),
    },
  });

  const maxxFormatted =
    maxxRawBalance !== undefined
      ? Number(formatUnits(maxxRawBalance, 18))
      : null;

  const {
    data: watchlistQueryData,
    isFetching: queryLoading,
    refetch: refetchWatchlist,
  } = useQuery<{
    items: WatchlistRow[];
    dbUnavailable: boolean;
    error: string | null;
  }>({
    queryKey: ["inkmaxxing-watchlist", activeOwner],
    enabled: isAddress(activeOwner),
    queryFn: async () => {
      const res = await fetch(
        `/api/watchlist?ownerAddress=${encodeURIComponent(activeOwner)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (res.status === 503) {
        return { items: [], dbUnavailable: true, error: null };
      }
      if (!res.ok) {
        return {
          items: [],
          dbUnavailable: false,
          error: data.error ?? `HTTP ${res.status}`,
        };
      }
      return {
        items: Array.isArray(data.items) ? (data.items as WatchlistRow[]) : [],
        dbUnavailable: false,
        error: null,
      };
    },
  });

  const rows = watchlistQueryData?.items ?? [];
  const effectiveDbUnavailable =
    dbUnavailable || Boolean(watchlistQueryData?.dbUnavailable);
  const watchlistLoading = queryLoading || mutationLoading;
  const watchlistError = mutationError ?? watchlistQueryData?.error ?? null;

  const handleAddWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAddress(activeOwner) || !isAddress(trackedInput.trim())) {
      setMutationError(
        "Provide valid 0x addresses for both Owner and Tracked Wallet."
      );
      return;
    }
    setMutationLoading(true);
    setMutationError(null);

    try {
      const res = await fetch("/api/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ownerAddress: activeOwner,
          trackedAddress: trackedInput.trim(),
          label: labelInput.trim(),
        }),
      });
      const data = await res.json();
      if (res.status === 503) {
        setDbUnavailable(true);
      } else if (!res.ok) {
        setMutationError(
          data.error ?? `Failed to add wallet (HTTP ${res.status})`
        );
      } else {
        setTrackedInput("");
        setLabelInput("");
        await refetchWatchlist();
      }
    } catch (err) {
      setMutationError(
        err instanceof Error ? err.message : "Failed to add wallet"
      );
    } finally {
      setMutationLoading(false);
    }
  };

  const handleDeleteWallet = async (id: string) => {
    if (!isAddress(activeOwner)) return;
    try {
      const res = await fetch(
        `/api/watchlist?id=${encodeURIComponent(id)}&ownerAddress=${encodeURIComponent(activeOwner)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        await refetchWatchlist();
      }
    } catch {
      // ignore transient error
    }
  };

  const simResult = useMemo(() => {
    const currentPts = Math.max(0, Number(simUserPoints) || 0);
    const dailyRate = Math.max(0, Number(simDailyPointsRate) || 0);
    const projectedAdditional = dailyRate * simDaysRemaining;
    const rawProjectedPoints = currentPts + projectedAdditional;
    const effectivePoints = simKbtcBoost
      ? rawProjectedPoints * 1.25
      : rawProjectedPoints;
    const ecoTotalPoints = Math.max(1, simTotalEcoPointsM * 1_000_000);
    const sharePct = (effectivePoints / ecoTotalPoints) * 100;
    const poolUsd = simPoolUsdM * 1_000_000;
    const impliedUsd = (effectivePoints / ecoTotalPoints) * poolUsd;

    return {
      effectivePoints,
      sharePct,
      impliedUsd,
    };
  }, [
    simUserPoints,
    simDailyPointsRate,
    simDaysRemaining,
    simKbtcBoost,
    simTotalEcoPointsM,
    simPoolUsdM,
  ]);

  const accessMode = chainStatus?.maxxAccessMode ?? "pre_tge_open";

  return (
    <div className="space-y-8">
      {/* 1. Access Status Header */}
      <InteractiveGlowCard halftone className="rounded-[4px] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#CBB8F9]">
              INKMAXXING · INK MAINNET 57073
            </p>
            <DecodeText
              as="h1"
              onMount
              text="WATCHLIST & *TGE SIMULATOR.*"
              className="mt-1.5 font-display text-2xl font-extrabold text-white sm:text-4xl"
            />
            <p className="mt-1.5 text-sm text-[#c8c4d8]">
              Track multi-wallet Maxxing Tiers, model transparent pro-rata TGE
              scenarios, and connect read-only Telegram alerts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {accessMode === "pre_tge_open" ? (
              <div className="inline-flex items-center gap-2 rounded-[2px] border border-[#3df57b]/40 bg-[#0f1b15] px-3.5 py-2 font-mono text-xs font-semibold text-[#3df57b]">
                <ShieldCheck className="h-4 w-4" />
                <span>Pre-TGE Open Access</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-[2px] border border-[#7C5CD6]/45 bg-[#171326] px-3.5 py-2 font-mono text-xs text-[#E8DEFF]">
                <Lock className="h-4 w-4 text-[#CBB8F9]" />
                <span>
                  Token-Gated · Balance:{" "}
                  {maxxFormatted !== null
                    ? `${maxxFormatted.toLocaleString()}`
                    : "Not Connected"}
                </span>
              </div>
            )}
            {mounted && !isConnected && (
              <button
                type="button"
                disabled={isConnecting}
                onClick={openWalletModal}
                className="pill-cta-white inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider disabled:opacity-50"
              >
                <Wallet className="h-3.5 w-3.5" />
                <span>{isConnecting ? "Connecting…" : "Connect Wallet"}</span>
              </button>
            )}
          </div>
        </div>
      </InteractiveGlowCard>

      {/* 2. Multi-Wallet Watchlist (Neon-Backed) */}
      <section className="glass-panel rounded-[4px] p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-widest text-[#3b82f6]">
              NEON POSTGRES PERSISTENCE
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-white">
              MULTI-WALLET WATCHLIST
            </h2>
          </div>

          <span className="recessed-cell inline-flex items-center gap-1.5 rounded-[2px] px-3 py-1 font-mono text-[11px] text-[#CBB8F9]">
            <Database className="h-3.5 w-3.5 text-[#A486EE]" />
            {effectiveDbUnavailable ? "DATABASE_URL Unset" : "Neon Connected"}
          </span>
        </div>

        {effectiveDbUnavailable && (
          <div className="mt-4 flex items-start gap-3 rounded-[3px] border border-[#ff6b4a]/40 bg-[#1d1113] p-4 text-xs text-[#ffd1c5]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#ff6b4a]" />
            <div>
              <p className="font-semibold text-white">
                Persistence Inactive (HTTP 503 — DATABASE_URL not configured)
              </p>
              <p className="mt-1 text-[#ffd1c5]/90">
                Multi-wallet watchlist storage activates automatically as soon
                as a Neon Postgres{" "}
                <code className="font-mono text-white">DATABASE_URL</code> is
                configured and{" "}
                <code className="font-mono text-white">pnpm run db:push</code>{" "}
                is applied.
              </p>
            </div>
          </div>
        )}

        <form
          onSubmit={handleAddWallet}
          className="mt-5 grid gap-3 md:grid-cols-12"
        >
          <input
            type="text"
            value={ownerInput || activeOwner}
            onChange={(e) => setOwnerInput(e.target.value)}
            placeholder="Owner 0x address (auto-filled when connected)"
            className="recessed-cell rounded-[3px] px-3.5 py-2.5 font-mono text-xs text-white outline-none focus:border-[#A486EE] md:col-span-4"
          />
          <input
            type="text"
            value={trackedInput}
            onChange={(e) => setTrackedInput(e.target.value)}
            placeholder="Tracked Ink 0x wallet address"
            className="recessed-cell rounded-[3px] px-3.5 py-2.5 font-mono text-xs text-white outline-none focus:border-[#A486EE] md:col-span-4"
          />
          <input
            type="text"
            value={labelInput}
            onChange={(e) => setLabelInput(e.target.value)}
            placeholder="Label (e.g. Main Vault)"
            maxLength={48}
            className="recessed-cell rounded-[3px] px-3.5 py-2.5 text-xs text-white outline-none focus:border-[#A486EE] md:col-span-2"
          />
          <button
            type="submit"
            disabled={watchlistLoading || effectiveDbUnavailable}
            className="pill-cta-white inline-flex cursor-pointer items-center justify-center gap-1.5 px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider disabled:opacity-45 md:col-span-2"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Track</span>
          </button>
        </form>

        {watchlistError && (
          <p className="mt-3 font-mono text-xs text-[#ff6b4a]">
            {watchlistError}
          </p>
        )}

        <div className="recessed-cell mt-5 divide-y divide-white/8 rounded-[3px]">
          {rows.length === 0 ? (
            <div className="px-4 py-8 text-center font-mono text-xs text-[#9a96ad]">
              {effectiveDbUnavailable
                ? "Connect Neon DATABASE_URL to persist and monitor tracked Ink wallets."
                : watchlistLoading
                  ? "Loading tracked wallets…"
                  : "No tracked wallets saved for this owner address yet."}
            </div>
          ) : (
            rows.map((row) => {
              const tierInfo =
                row.lastScore !== null && row.lastScore <= 4
                  ? getTierByLevel(row.lastScore)
                  : null;
              return (
                <div
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-white">
                      {row.label || "Tracked Ink Wallet"}
                    </div>
                    <div className="truncate font-mono text-[11px] text-[#9a96ad]">
                      {row.trackedAddress}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                    <span className="rounded-[2px] border border-[#7C5CD6]/45 bg-[#171326] px-2.5 py-1 text-[#CBB8F9]">
                      {tierInfo
                        ? `Tier ${tierInfo.level} — ${tierInfo.name}`
                        : "Live on Progress"}
                    </span>
                    {row.lastBlockNumber && (
                      <span className="hidden text-[#9a96ad] sm:inline">
                        #{row.lastBlockNumber.toLocaleString()}
                      </span>
                    )}
                    <a
                      href={explorerAddressUrl(row.trackedAddress)}
                      target="_blank"
                      rel="noreferrer"
                      className="glass-circle inline-flex items-center gap-1 px-3 py-1 text-white"
                    >
                      <span>Explorer</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <Link
                      href="/routine"
                      className="glass-circle inline-flex items-center gap-1 px-3 py-1 text-[#CBB8F9] hover:text-white"
                    >
                      <span>Routine</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleDeleteWallet(row.id)}
                      aria-label="Remove tracked wallet"
                      className="cursor-pointer rounded-[2px] p-1.5 text-[#9a96ad] transition hover:bg-[#1d1113] hover:text-[#ff6b4a]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* 3. Transparent Pro-Rata TGE Allocation Simulator + Read-Only Telegram Card */}
      <div className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
        {/* Pro-Rata Simulator */}
        <section className="glass-panel rounded-[4px] p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-widest text-[#3df57b]">
                PRO-RATA MATH MODEL
              </p>
              <h2 className="mt-1 flex items-center gap-2 font-display text-xl font-bold text-white">
                <Calculator className="h-5 w-5 text-[#3df57b]" />
                <span>TGE ALLOCATION SIMULATOR</span>
              </h2>
            </div>
            {seededFromWallet && (
              <span className="rounded-[2px] border border-[#3df57b]/35 bg-[#0f1b15] px-2.5 py-1 font-mono text-[10px] text-[#3df57b]">
                Seeded from {seededFromWallet.slice(0, 6)}…
                {seededFromWallet.slice(-4)}
              </span>
            )}
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-xs">
              <span className="font-mono text-[#c8c4d8]">
                Current TydroInkPoints
              </span>
              <input
                type="number"
                min="0"
                step="any"
                value={simUserPoints}
                onChange={(e) => setSimUserPoints(e.target.value)}
                className="recessed-cell w-full rounded-[3px] px-3.5 py-2 font-mono text-sm text-white outline-none focus:border-[#A486EE]"
              />
            </label>

            <label className="space-y-1.5 text-xs">
              <span className="font-mono text-[#c8c4d8]">
                Est. Daily Points Accrual
              </span>
              <input
                type="number"
                min="0"
                step="any"
                value={simDailyPointsRate}
                onChange={(e) => setSimDailyPointsRate(e.target.value)}
                className="recessed-cell w-full rounded-[3px] px-3.5 py-2 font-mono text-sm text-white outline-none focus:border-[#A486EE]"
              />
            </label>

            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between font-mono text-[#c8c4d8]">
                <span>Assumed Community Pool</span>
                <strong className="text-white">${simPoolUsdM}M</strong>
              </div>
              <input
                type="range"
                min={20}
                max={500}
                step={10}
                value={simPoolUsdM}
                onChange={(e) => setSimPoolUsdM(Number(e.target.value))}
                className="w-full accent-[#A486EE]"
              />
            </label>

            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between font-mono text-[#c8c4d8]">
                <span>Total Ecosystem Points</span>
                <strong className="text-white">
                  {simTotalEcoPointsM}M pts
                </strong>
              </div>
              <input
                type="range"
                min={25}
                max={1000}
                step={25}
                value={simTotalEcoPointsM}
                onChange={(e) => setSimTotalEcoPointsM(Number(e.target.value))}
                className="w-full accent-[#CBB8F9]"
              />
            </label>

            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between font-mono text-[#c8c4d8]">
                <span>Projected Days Remaining</span>
                <strong className="text-white">{simDaysRemaining}d</strong>
              </div>
              <input
                type="range"
                min={0}
                max={365}
                step={5}
                value={simDaysRemaining}
                onChange={(e) => setSimDaysRemaining(Number(e.target.value))}
                className="w-full accent-[#7C5CD6]"
              />
            </label>

            <div className="recessed-cell flex items-center justify-between rounded-[3px] px-4 py-3">
              <div>
                <div className="font-mono text-xs text-white">
                  kBTC Season 2 +25% Boost
                </div>
                <div className="text-[11px] text-[#9a96ad]">
                  Applies 1.25× multiplier to projected points
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSimKbtcBoost((v) => !v)}
                className={`cursor-pointer rounded-[2px] px-3 py-1.5 font-mono text-xs font-bold uppercase transition ${
                  simKbtcBoost
                    ? "bg-[#FFFFFF] text-[#0B0A10]"
                    : "border border-white/15 bg-[#151320] text-[#CBB8F9]"
                }`}
              >
                {simKbtcBoost ? "ON (1.25×)" : "OFF"}
              </button>
            </div>
          </div>

          <div className="recessed-cell mt-5 grid gap-3 rounded-[3px] p-4 sm:grid-cols-3">
            <div>
              <div className="font-mono text-[10px] text-[#9a96ad]">
                EFFECTIVE POINTS
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-white">
                <OdometerNumber
                  value={Math.round(simResult.effectivePoints)}
                />
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] text-[#9a96ad]">
                PRO-RATA SHARE
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#CBB8F9]">
                <OdometerNumber value={`${simResult.sharePct.toFixed(5)}%`} />
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] text-[#9a96ad]">
                IMPLIED SCENARIO USD
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#3df57b]">
                <OdometerNumber
                  value={`$${Math.round(simResult.impliedUsd).toLocaleString("en-US")}`}
                />
              </div>
            </div>
          </div>

          <p className="mt-4 font-mono text-[11px] text-[#9a96ad]">
            Transparent pro-rata math model only — {INKMAXXING_DISCLAIMER}
          </p>
        </section>

        {/* Read-Only Telegram Companion Card */}
        <section className="glass-panel flex flex-col justify-between rounded-[4px] p-5 sm:p-7">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-widest text-[#ff5fa2]">
              READ-ONLY COMPANION
            </p>
            <h2 className="mt-1 flex items-center gap-2 font-display text-xl font-bold text-white">
              <Send className="h-5 w-5 text-[#ff5fa2]" />
              <span>TELEGRAM ALERTS</span>
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#c8c4d8]">
              Webhook endpoint{" "}
              <code className="font-mono text-white/85">/api/tg/webhook</code>{" "}
              delivers live Ink 57073 Maxxing Tier updates, Merkl boost
              listings, and GM/Health reminders directly to Telegram.
            </p>

            <div className="mt-4 space-y-2 font-mono text-xs">
              {[
                {
                  cmd: "/progress <0x...>",
                  desc: "Live Ink 57073 Maxxing Tier & Tydro snapshot",
                },
                {
                  cmd: "/boosts",
                  desc: "Top 5 live TydroInkPoints campaigns",
                },
                {
                  cmd: "/watch <0x...>",
                  desc: "Bind your read-only alert address",
                },
              ].map((item) => (
                <div
                  key={item.cmd}
                  className="recessed-cell rounded-[3px] px-3.5 py-2.5"
                >
                  <div className="font-semibold text-[#CBB8F9]">{item.cmd}</div>
                  <div className="mt-0.5 font-sans text-[11px] text-[#9a96ad]">
                    {item.desc}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 rounded-[3px] border border-[#3df57b]/35 bg-[#0f1b15] p-3.5 text-xs text-[#c9ffdb]">
            <div className="flex items-center gap-2 font-mono font-semibold text-[#3df57b]">
              <Bell className="h-4 w-4" />
              <span>ZERO PRIVATE KEYS · READ-ONLY ALERTS ONLY</span>
            </div>
            <p className="mt-1 text-[11px] text-[#c9ffdb]/85">
              INKMAXXING never asks for seed phrases, signing keys, or custodial
              deposits. {INKMAXXING_DISCLAIMER}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
