"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Circle,
  Coins,
  Download,
  ExternalLink,
  Flame,
  Layers,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { useAccount, useChainId, useSwitchChain } from "wagmi";
import { ThermalChromeArtifact } from "@/components/artifacts/ThermalChromeArtifact";
import { useWalletConnectModal } from "@/components/chrome/WalletConnectModal";
import { DecodeText } from "@/components/motion/DecodeText";
import { InteractiveGlowCard } from "@/components/motion/InteractiveGlowCard";
import { OdometerNumber } from "@/components/motion/OdometerNumber";
import {
  explorerAddressUrl,
  INK_CHAIN_ID,
  INK_CONTRACTS,
  INKMAXXING_DISCLAIMER,
} from "@/lib/ink/constants";
import { exportTierCardPng } from "@/lib/ink/shareCardCanvas";
import { MAXXING_TIERS } from "@/lib/ink/tiers";
import type { MaxxingTierLevel, WalletProgressResult } from "@/lib/ink/types";

function formatUsd(value: number): string {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(2)}K`;
  return `$${value.toFixed(2)}`;
}

function getTierCardBorder(level: MaxxingTierLevel): string {
  switch (level) {
    case 4:
      return "border-[#CBB8F9]/60 bg-[linear-gradient(180deg,#181427_0%,#111019_55%)]";
    case 3:
      return "border-[#A486EE]/50 bg-[linear-gradient(180deg,#151223_0%,#111019_60%)]";
    case 2:
      return "border-[#7C5CD6]/45";
    case 1:
      return "border-[#C4B0F8]/22";
    default:
      return "border-white/12";
  }
}

const HOW_TO_MAXX = [
  {
    num: "01",
    text: "Connect wallet on Ink Mainnet (57073).",
  },
  {
    num: "02",
    text: "Run Daily Routine: InkGM → Tydro (as desired) → Merkl claims → wrap/swap diversity.",
  },
  {
    num: "03",
    text: "Check Progress for Maxxing Tier + next actions.",
  },
] as const;

export function ProgressExperience() {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [exportingPng, setExportingPng] = useState(false);

  const { address: connectedAddress, isConnected } = useAccount();
  const chainId = useChainId();
  const { openWalletModal, isConnecting } = useWalletConnectModal();
  const { switchChain, isPending: isSwitching } = useSwitchChain();

  const isWrongChain = mounted && isConnected && chainId !== INK_CHAIN_ID;
  const canQueryProgress = Boolean(mounted && isConnected && connectedAddress);

  const {
    data: progress,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useQuery<WalletProgressResult>({
    queryKey: ["inkmaxxing-wallet-progress", connectedAddress],
    enabled: canQueryProgress,
    queryFn: async () => {
      if (!connectedAddress) throw new Error("No wallet connected");
      const res = await fetch(
        `/api/progress/${encodeURIComponent(connectedAddress)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.error ?? `Live Ink 57073 telemetry returned HTTP ${res.status}.`
        );
      }
      return data as WalletProgressResult;
    },
  });

  const handleConnect = () => {
    openWalletModal();
  };

  const handleDownloadTierCard = async () => {
    if (!progress || exportingPng) return;
    setExportingPng(true);
    try {
      await exportTierCardPng(progress);
    } finally {
      setExportingPng(false);
    }
  };

  // ── DISCONNECTED STATE ────────────────────────────────────────────────────
  if (!mounted || !isConnected || !connectedAddress) {
    return (
      <div className="space-y-8">
        <InteractiveGlowCard
          halftone
          className="rounded-[4px] p-7 sm:p-10 lg:p-12"
        >
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-7">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-md border border-[#7C5CD6]/50 bg-[#0C0B12]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/logo.png"
                    alt="INKMAXXING logo"
                    className="h-full w-full object-cover"
                  />
                </span>
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#CBB8F9]">
                    CONNECTED-WALLET MAXXING TIER
                  </p>
                  <span className="font-display text-lg font-bold text-white">
                    INKMAXXING PROGRESS
                  </span>
                </div>
              </div>

              <DecodeText
                as="h1"
                onMount
                text="CONNECT TO VIEW YOUR *MAXXING TIER.*"
                className="font-display text-3xl font-extrabold uppercase leading-[1.06] text-white sm:text-5xl"
              />

              <p className="max-w-xl text-sm leading-relaxed text-[#c8c4d8] sm:text-base">
                INKMAXXING grades your connected wallet&apos;s live on-chain
                Ink Mainnet (57073) activity across InkGM, Tydro reserves, Merkl
                TydroInkPoints, and wrap/swap diversity.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={!mounted || isConnecting}
                  onClick={handleConnect}
                  className="pill-cta-white inline-flex h-12 cursor-pointer items-center gap-2 px-6 font-mono text-xs font-bold uppercase tracking-wider disabled:opacity-50"
                >
                  <Wallet className="h-4 w-4" />
                  <span>
                    {isConnecting
                      ? "Connecting…"
                      : "Connect Wallet on Ink (57073)"}
                  </span>
                </button>

                <Link
                  href="/routine"
                  className="glass-circle inline-flex h-12 items-center gap-2 px-5 font-mono text-xs font-semibold uppercase tracking-wider text-white"
                >
                  <span>Open Routine</span>
                  <ArrowRight className="h-4 w-4 text-[#CBB8F9]" />
                </Link>
              </div>

              <p className="font-mono text-[11px] text-[#9a96ad]">
                {INKMAXXING_DISCLAIMER}
              </p>
            </div>

            {/* Right 5 cols: 3-Step How to Maxx Guide */}
            <div className="space-y-3 lg:col-span-5">
              <div className="recessed-cell rounded-[4px] p-5 sm:p-6">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#CBB8F9]">
                  HOW TO MAXX
                </p>
                <div className="mt-4 space-y-2.5">
                  {HOW_TO_MAXX.map((step) => (
                    <div
                      key={step.num}
                      className="flex items-start gap-3 rounded-[3px] border border-white/8 bg-[#111019] p-3.5"
                    >
                      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] border border-[#7C5CD6]/50 bg-[#171326] font-mono text-[11px] font-bold text-[#CBB8F9]">
                        {step.num}
                      </span>
                      <p className="text-xs leading-relaxed text-white/95">
                        {step.text}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </InteractiveGlowCard>

        {/* 5 Maxxing Tiers Ladder Preview */}
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {MAXXING_TIERS.map((tier) => (
            <div
              key={tier.level}
              className={`rounded-[4px] border bg-[#111019] p-4 ${
                tier.level === 4
                  ? "border-[#A486EE]/55"
                  : "border-[#C4B0F8]/15"
              }`}
            >
              <div className="flex items-center justify-between font-mono text-[10px] text-[#CBB8F9]">
                <span>TIER {tier.level}</span>
                <span>LEVEL {tier.level}/4</span>
              </div>
              <div className="mt-2 font-display text-base font-bold text-white">
                {tier.name}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9a96ad]">
                {tier.tagline}
              </p>
            </div>
          ))}
        </section>
      </div>
    );
  }

  // ── CONNECTED STATE ───────────────────────────────────────────────────────
  const activeReserves =
    progress?.activityReport.tydro.reserves.filter(
      (r) => r.supplied > 0 || r.borrowed > 0 || r.walletBalance > 0
    ) ?? [];

  return (
    <div className="space-y-8">
      {/* Top Connected Wallet Controls + Wrong Network Guard */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#C4B0F8]/15 bg-[#111019] px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#3df57b]/35 bg-[#0f1b15] px-2.5 py-1 text-[#3df57b]">
            <ShieldCheck className="h-3.5 w-3.5" />
            CONNECTED WALLET
          </span>
          <a
            href={explorerAddressUrl(connectedAddress)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-white hover:text-[#CBB8F9]"
          >
            <span>
              {connectedAddress.slice(0, 8)}…{connectedAddress.slice(-6)}
            </span>
            <ExternalLink className="h-3 w-3 text-[#CBB8F9]" />
          </a>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isWrongChain && (
            <button
              type="button"
              disabled={isSwitching}
              onClick={() => switchChain({ chainId: INK_CHAIN_ID })}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[#ff6b4a]/50 bg-[#1d1113] px-4 py-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-[#ffd1c5] transition hover:border-[#ff6b4a] disabled:opacity-50"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>
                {isSwitching ? "Switching…" : "Switch to Ink 57073"}
              </span>
            </button>
          )}

          <button
            type="button"
            disabled={isFetching}
            onClick={() => void refetch()}
            className="glass-circle inline-flex cursor-pointer items-center gap-1.5 px-4 py-1.5 font-mono text-xs uppercase tracking-wider text-white disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-[#CBB8F9] ${isFetching ? "animate-spin" : ""}`}
            />
            <span>{isFetching ? "Refreshing…" : "Refresh Live Data"}</span>
          </button>
        </div>
      </div>

      {/* Loading State */}
      {isLoading && (
        <InteractiveGlowCard className="rounded-[4px] px-8 py-14 text-center">
          <div className="flex justify-center">
            <ThermalChromeArtifact
              variant="readiness"
              energy={0.85}
              className="h-56 w-56"
            />
          </div>
          <DecodeText
            as="p"
            onMount
            speed={16}
            text="SYNCING LIVE INK 57073 PROGRESS..."
            className="mt-4 font-display text-xl font-bold text-white"
          />
          <p className="mt-2 font-mono text-xs text-[#9a96ad]">
            Reading InkGM, all 14 Tydro reserves, and Merkl v4 rewards…
          </p>
        </InteractiveGlowCard>
      )}

      {/* Honest Error State */}
      {!isLoading && error && (
        <div className="flex items-start gap-3 rounded-[4px] border border-[#ff6b4a]/45 bg-[#1d1113] p-6 text-sm text-[#ffd1c5]">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#ff6b4a]" />
          <div>
            <p className="font-display font-bold text-white">
              Live Ink 57073 Progress Temporarily Unavailable
            </p>
            <p className="mt-1 text-xs text-[#ffd1c5]/90">
              {error instanceof Error
                ? error.message
                : "Upstream RPC or Merkl query failed."}
            </p>
          </div>
        </div>
      )}

      {/* Connected Progress Dashboard */}
      {!isLoading && progress && (
        <>
          {/* 1. HERO TIER SHOWCASE CARD */}
          <InteractiveGlowCard
            halftone
            className={`rounded-[4px] p-6 sm:p-8 lg:p-10 ${getTierCardBorder(progress.currentTier.level)}`}
          >
            <div className="grid items-center gap-8 lg:grid-cols-12">
              {/* Left 7 Cols: Tier Headline, Ladder, Metadata & Actions */}
              <div className="space-y-5 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-md border border-[#7C5CD6]/50 bg-[#0C0B12]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/logo.png"
                        alt="INKMAXXING"
                        className="h-full w-full object-cover"
                      />
                    </span>
                    <div>
                      <div className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#CBB8F9]">
                        INKMAXXING · CURRENT MAXXING TIER
                      </div>
                      <div className="font-mono text-xs text-[#9a96ad]">
                        Level {progress.currentTier.level} of 4
                      </div>
                    </div>
                  </div>

                  <a
                    href={progress.blockUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="recessed-cell inline-flex items-center gap-1.5 rounded-[3px] px-3.5 py-1.5 font-mono text-[11px] text-[#CBB8F9] transition hover:border-[#A486EE] hover:text-white"
                  >
                    <span>
                      Ink Block #{progress.blockNumber.toLocaleString("en-US")}
                    </span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#FFFFFF] px-3 py-1 font-mono text-xs font-bold text-[#0B0A10]">
                    <Layers className="h-3.5 w-3.5" />
                    TIER {progress.currentTier.level}
                  </span>
                  <DecodeText
                    as="h1"
                    triggerKey={progress.currentTier.level}
                    text={progress.currentTier.name.toUpperCase()}
                    className="mt-3 font-display text-4xl font-extrabold uppercase leading-[1.02] text-white sm:text-6xl"
                  />
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#c8c4d8]">
                    {progress.currentTier.tagline}
                  </p>
                </div>

                {/* Bespoke 5-Tier Stepped Visual Progression Ladder (0 -> 4) */}
                <div className="space-y-2.5 pt-1">
                  <div className="grid grid-cols-5 gap-2">
                    {MAXXING_TIERS.map((step) => {
                      const reached = step.level <= progress.currentTier.level;
                      const isCurrent =
                        step.level === progress.currentTier.level;
                      return (
                        <div key={step.level} className="space-y-1.5">
                          <div
                            className={`h-2 rounded-[1px] transition-all duration-500 ${
                              reached
                                ? step.level === 4
                                  ? "bg-gradient-to-r from-[#3b82f6] via-[#3df57b] to-[#CBB8F9]"
                                  : step.level === 3
                                    ? "bg-gradient-to-r from-[#A486EE] to-[#CBB8F9]"
                                    : "bg-[#A486EE]"
                                : "bg-white/10"
                            }`}
                          />
                          <div
                            className={`font-mono text-[10px] leading-tight ${
                              isCurrent
                                ? "font-bold text-white"
                                : reached
                                  ? "text-[#CBB8F9]"
                                  : "text-[#9a96ad]/65"
                            }`}
                          >
                            <div>T{step.level}</div>
                            <div className="hidden truncate sm:block">
                              {step.name.replace(" Maxxing", "")}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Proof & Export Row */}
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    disabled={exportingPng}
                    onClick={() => void handleDownloadTierCard()}
                    className="pill-cta-white inline-flex h-11 cursor-pointer items-center gap-2 px-5 font-mono text-xs font-bold uppercase tracking-wider disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>
                      {exportingPng
                        ? "Rendering PNG…"
                        : "Download Tier Card PNG"}
                    </span>
                  </button>

                  <Link
                    href="/routine"
                    className="glass-circle inline-flex h-11 items-center gap-2 px-5 font-mono text-xs font-semibold uppercase tracking-wider text-white"
                  >
                    <span>Run Daily Routine</span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#CBB8F9]" />
                  </Link>

                  <a
                    href={progress.explorerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-xs text-[#CBB8F9] underline decoration-[rgba(203,184,249,0.4)] underline-offset-4 hover:text-white"
                  >
                    <span>Blockscout Proof</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                <div className="recessed-cell rounded-[3px] px-4 py-2.5 font-mono text-[11px] text-[#9a96ad]">
                  <span className="text-[#CBB8F9]">Proof:</span>{" "}
                  {progress.proofHash.slice(0, 18)}…
                  {progress.proofHash.slice(-10)} · {progress.disclaimer}
                </div>
              </div>

              {/* Right 5 Cols: Matching Studio Chrome Artifact + Snapshot Stats */}
              <div className="flex flex-col items-center lg:col-span-5">
                <ThermalChromeArtifact
                  variant={progress.currentTier.artifactVariant}
                  energy={0.28 + progress.currentTier.level * 0.18}
                  className="h-60 w-60 sm:h-72 sm:w-72"
                />

                <div className="mt-4 grid w-full grid-cols-3 gap-2.5 font-mono">
                  <div className="recessed-cell rounded-[3px] p-3 text-center">
                    <div className="text-[10px] text-[#9a96ad]">SUPPLIED</div>
                    <div className="mt-1 text-sm font-bold text-white">
                      <OdometerNumber
                        value={formatUsd(
                          progress.activityReport.tydro.totalSuppliedUsd
                        )}
                      />
                    </div>
                  </div>
                  <div className="recessed-cell rounded-[3px] p-3 text-center">
                    <div className="text-[10px] text-[#9a96ad]">POINTS</div>
                    <div className="mt-1 text-sm font-bold text-[#CBB8F9]">
                      <OdometerNumber
                        value={progress.activityReport.merkl.pointsDisplay}
                      />
                    </div>
                  </div>
                  <div className="recessed-cell rounded-[3px] p-3 text-center">
                    <div className="text-[10px] text-[#9a96ad]">TX DEPTH</div>
                    <div className="mt-1 text-sm font-bold text-white">
                      <OdometerNumber
                        value={progress.activityReport.diversity.txCount}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </InteractiveGlowCard>

          {/* 2. NEXT UNLOCK CHECKLIST */}
          <section className="glass-panel rounded-[4px] p-6 sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#CBB8F9]">
                  NEXT UNLOCK CHECKLIST
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold text-white">
                  {progress.nextTier
                    ? `Unlock Tier ${progress.nextTier.level} — ${progress.nextTier.name}`
                    : "Max Tier Reached — Keep Cadence Active"}
                </h2>
              </div>

              <Link
                href="/routine"
                className="glass-circle inline-flex items-center gap-1.5 px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-white"
              >
                <span>Open Full Routine</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#CBB8F9]" />
              </Link>
            </div>

            {progress.nextTier ? (
              <div className="mt-5 grid gap-3 md:grid-cols-2">
                {progress.nextTier.unlockRequirements.map((req) => (
                  <div
                    key={req.id}
                    className={`flex flex-col justify-between gap-4 rounded-[3px] border p-4 sm:p-5 ${
                      req.completed
                        ? "border-[#3df57b]/30 bg-[#0f1b15]/60"
                        : "border-white/10 bg-[#0C0B12]"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {req.completed ? (
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#3df57b]" />
                      ) : (
                        <Circle className="mt-0.5 h-5 w-5 shrink-0 text-[#A486EE]" />
                      )}
                      <div>
                        <div className="font-display text-sm font-bold text-white">
                          {req.title}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#9a96ad]">
                          {req.detail}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-white/8 pt-3">
                      <span className="font-mono text-[10.5px] uppercase text-[#9a96ad]">
                        {req.completed ? "COMPLETED" : "ACTION REQUIRED"}
                      </span>
                      <Link
                        href={req.routineHash}
                        className={`inline-flex items-center gap-1 px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider transition ${
                          req.completed
                            ? "glass-circle text-[#CBB8F9] hover:text-white"
                            : "pill-cta-white"
                        }`}
                      >
                        <span>{req.actionLabel}</span>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-[3px] border border-[#7C5CD6]/45 bg-[#151224] p-5">
                <div className="flex items-center gap-3">
                  <Sparkles className="h-5 w-5 text-[#CBB8F9]" />
                  <p className="text-sm text-white">
                    You have reached Tier 4 (Ultra Maxxing). Keep your daily
                    InkGM check-ins fresh, monitor Tydro Health Factor, and
                    harvest ready Merkl rewards.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/routine?focus=gm#gm"
                    className="pill-cta-white px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider"
                  >
                    Run InkGM →
                  </Link>
                  <Link
                    href="/routine?focus=claim#claim"
                    className="glass-circle px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-white"
                  >
                    Claim Merkl →
                  </Link>
                </div>
              </div>
            )}
          </section>

          {/* 3. LIVE TECHNICAL ACTIVITY REPORT */}
          <section className="space-y-5">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#CBB8F9]">
                LIVE TECHNICAL ACTIVITY REPORT
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
                Verified Ink Mainnet (57073) Breakdown
              </h2>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              {/* Panel A: InkGM Cadence */}
              <InteractiveGlowCard className="rounded-[4px] p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-[11px] uppercase tracking-wider text-[#CBB8F9]">
                      INKGM CADENCE
                    </p>
                    <h3 className="mt-1 flex items-center gap-2 font-display text-lg font-bold text-white">
                      <Flame className="h-5 w-5 text-[#A486EE]" />
                      <span>Daily Check-In Telemetry</span>
                    </h3>
                  </div>
                  <span
                    className={`rounded-[2px] px-2.5 py-1 font-mono text-[11px] font-semibold ${
                      progress.activityReport.gm.canGmNow
                        ? "border border-[#3df57b]/40 bg-[#0f1b15] text-[#3df57b]"
                        : "border border-[#7C5CD6]/45 bg-[#171326] text-[#CBB8F9]"
                    }`}
                  >
                    {progress.activityReport.gm.canGmNow
                      ? "READY NOW"
                      : "ACTIVE 24H WINDOW"}
                  </span>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3 font-mono text-xs">
                  <div className="recessed-cell rounded-[3px] p-3.5">
                    <div className="text-[10px] text-[#9a96ad]">LAST GM</div>
                    <div className="mt-1 text-sm font-semibold text-white">
                      {progress.activityReport.gm.lastGmTimestamp > 0
                        ? `${progress.activityReport.gm.hoursSinceLastGm?.toFixed(1)}h ago`
                        : "Never"}
                    </div>
                  </div>
                  <div className="recessed-cell rounded-[3px] p-3.5">
                    <div className="text-[10px] text-[#9a96ad]">CONTRACT</div>
                    <a
                      href={explorerAddressUrl(INK_CONTRACTS.INK_GM)}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-[#CBB8F9] hover:text-white"
                    >
                      <span>0x9F50…2d3F</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-white/8 pt-3.5">
                  <span className="font-mono text-[11px] text-[#9a96ad]">
                    0 ETH protocol fee · 86,400s cooldown
                  </span>
                  <Link
                    href="/routine?focus=gm#gm"
                    className="font-mono text-xs font-semibold text-[#CBB8F9] hover:text-white"
                  >
                    Run InkGM →
                  </Link>
                </div>
              </InteractiveGlowCard>

              {/* Panel B: Merkl Points & Claims */}
              <InteractiveGlowCard className="rounded-[4px] p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-[11px] uppercase tracking-wider text-[#ff5fa2]">
                      MERKL V4 REWARDS
                    </p>
                    <h3 className="mt-1 flex items-center gap-2 font-display text-lg font-bold text-white">
                      <Sparkles className="h-5 w-5 text-[#A486EE]" />
                      <span>TydroInkPoints & Claims</span>
                    </h3>
                  </div>
                  <a
                    href={explorerAddressUrl(INK_CONTRACTS.MERKL_DISTRIBUTOR)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-[#CBB8F9] hover:text-white"
                  >
                    <span>0x3Ef3…d9Ae</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3 font-mono text-xs">
                  <div className="recessed-cell rounded-[3px] p-3.5">
                    <div className="text-[10px] text-[#9a96ad]">
                      TYDROINKPOINTS
                    </div>
                    <div className="mt-1 text-lg font-bold text-[#CBB8F9]">
                      {progress.activityReport.merkl.pointsDisplay}
                    </div>
                  </div>
                  <div className="recessed-cell rounded-[3px] p-3.5">
                    <div className="text-[10px] text-[#9a96ad]">
                      CLAIMABLE ERC-20
                    </div>
                    <div className="mt-1 text-lg font-bold text-[#3df57b]">
                      $
                      {progress.activityReport.merkl.totalClaimableUsd.toFixed(
                        2
                      )}{" "}
                      <span className="text-xs font-normal text-[#9a96ad]">
                        (
                        {
                          progress.activityReport.merkl.claimableErc20Rewards
                            .length
                        }
                        )
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-white/8 pt-3.5">
                  <span className="font-mono text-[11px] text-[#9a96ad]">
                    Direct MerklDistributor calls · 0% fee
                  </span>
                  <Link
                    href="/routine?focus=claim#claim"
                    className="font-mono text-xs font-semibold text-[#CBB8F9] hover:text-white"
                  >
                    Claim Merkl →
                  </Link>
                </div>
              </InteractiveGlowCard>

              {/* Panel C: Tydro Positions & Safety */}
              <InteractiveGlowCard className="rounded-[4px] p-6 lg:col-span-2">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-[11px] uppercase tracking-wider text-[#3df57b]">
                      TYDRO POSITIONS & SAFETY
                    </p>
                    <h3 className="mt-1 flex items-center gap-2 font-display text-lg font-bold text-white">
                      <Coins className="h-5 w-5 text-[#A486EE]" />
                      <span>14-Reserve Collateral & Live APYs</span>
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                    <span
                      className={`rounded-[2px] px-2.5 py-1 font-semibold ${
                        progress.activityReport.tydro.kbtcBoost.active
                          ? "border border-[#3df57b]/40 bg-[#0f1b15] text-[#3df57b]"
                          : "border border-white/12 bg-[#0C0B12] text-[#9a96ad]"
                      }`}
                    >
                      kBTC S2 +25% Boost:{" "}
                      {progress.activityReport.tydro.kbtcBoost.active
                        ? "ACTIVE"
                        : "OFF"}
                    </span>
                    <Link
                      href="/routine?focus=supply#supply"
                      className="pill-cta-white px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider"
                    >
                      Supply / Withdraw →
                    </Link>
                  </div>
                </div>

                <div className="mt-5 grid gap-3 font-mono sm:grid-cols-3">
                  <div className="recessed-cell rounded-[3px] p-4">
                    <div className="text-[10px] text-[#9a96ad]">
                      TOTAL SUPPLIED
                    </div>
                    <div className="mt-1 text-xl font-bold text-white">
                      {formatUsd(
                        progress.activityReport.tydro.totalSuppliedUsd
                      )}
                    </div>
                  </div>
                  <div className="recessed-cell rounded-[3px] p-4">
                    <div className="text-[10px] text-[#9a96ad]">
                      TOTAL BORROWED
                    </div>
                    <div className="mt-1 text-xl font-bold text-[#ff6b4a]">
                      {formatUsd(
                        progress.activityReport.tydro.totalBorrowedUsd
                      )}
                    </div>
                  </div>
                  <div className="recessed-cell rounded-[3px] p-4">
                    <div className="text-[10px] text-[#9a96ad]">
                      HEALTH FACTOR
                    </div>
                    <div className="mt-1 text-xl font-bold text-[#3df57b]">
                      {progress.activityReport.tydro.healthFactorDisplay}
                    </div>
                  </div>
                </div>

                {activeReserves.length > 0 ? (
                  <div className="recessed-cell mt-4 overflow-x-auto rounded-[3px]">
                    <table className="w-full min-w-[560px] text-left font-mono text-xs">
                      <thead>
                        <tr className="border-b border-white/8 text-[10px] uppercase text-[#9a96ad]">
                          <th className="px-4 py-3">Asset</th>
                          <th className="px-4 py-3">Supplied</th>
                          <th className="px-4 py-3">Borrowed</th>
                          <th className="px-4 py-3">Wallet</th>
                          <th className="px-4 py-3 text-right">
                            Live Supply / Borrow APY
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/8">
                        {activeReserves.map((res) => (
                          <tr key={res.address}>
                            <td className="px-4 py-3 font-semibold text-white">
                              {res.symbol}
                              {res.isKbtcBoost && (
                                <span className="ml-1.5 rounded-[2px] border border-[#ff6b4a]/40 bg-[#1d1113] px-1.5 py-0.5 text-[9.5px] text-[#ffd1c5]">
                                  +25%
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-white">
                              {formatUsd(res.suppliedUsd)}
                            </td>
                            <td className="px-4 py-3 text-[#ff6b4a]">
                              {formatUsd(res.borrowedUsd)}
                            </td>
                            <td className="px-4 py-3 text-[#9a96ad]">
                              {formatUsd(res.walletValueUsd)}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <span className="text-[#3df57b]">
                                {res.supplyApyPct.toFixed(2)}%
                              </span>
                              <span className="mx-1.5 text-white/30">/</span>
                              <span className="text-[#ff6b4a]">
                                {res.borrowApyPct.toFixed(2)}%
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="recessed-cell mt-4 rounded-[3px] p-4 font-mono text-xs text-[#9a96ad]">
                    No active Tydro reserve balances detected yet. Supply any
                    supported Ink reserve via{" "}
                    <Link
                      href="/routine?focus=supply#supply"
                      className="text-[#CBB8F9] underline"
                    >
                      Routine Console
                    </Link>{" "}
                    to start earning live APY + TydroInkPoints.
                  </div>
                )}
              </InteractiveGlowCard>

              {/* Panel D: Wrap / Swap Diversity & Cadence */}
              <InteractiveGlowCard className="rounded-[4px] p-6 lg:col-span-2">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-[11px] uppercase tracking-wider text-[#3b82f6]">
                      WRAP / SWAP DIVERSITY & CADENCE
                    </p>
                    <h3 className="mt-1 flex items-center gap-2 font-display text-lg font-bold text-white">
                      <Activity className="h-5 w-5 text-[#A486EE]" />
                      <span>Ink Footprint & Ecosystem Holdings</span>
                    </h3>
                  </div>

                  <span className="recessed-cell rounded-[2px] px-3 py-1 font-mono text-[10.5px] text-[#CBB8F9]">
                    Indexer: {progress.indexerMode}
                  </span>
                </div>

                <div className="mt-5 grid gap-3 font-mono sm:grid-cols-4">
                  <div className="recessed-cell rounded-[3px] p-4">
                    <div className="text-[10px] text-[#9a96ad]">
                      VERIFIED NONCE
                    </div>
                    <div className="mt-1 text-lg font-bold text-white">
                      {progress.activityReport.diversity.txCount.toLocaleString()}{" "}
                      txs
                    </div>
                  </div>
                  <div className="recessed-cell rounded-[3px] p-4">
                    <div className="text-[10px] text-[#9a96ad]">NATIVE ETH</div>
                    <div className="mt-1 text-lg font-bold text-white">
                      {progress.activityReport.diversity.nativeEth.toFixed(4)}{" "}
                      ETH
                    </div>
                  </div>
                  <div className="recessed-cell rounded-[3px] p-4">
                    <div className="text-[10px] text-[#9a96ad]">
                      ACTIVE PRIMITIVES
                    </div>
                    <div className="mt-1 text-lg font-bold text-[#CBB8F9]">
                      {progress.activityReport.diversity.activePrimitivesCount}{" "}
                      / 4
                    </div>
                  </div>
                  <div className="recessed-cell rounded-[3px] p-4">
                    <div className="text-[10px] text-[#9a96ad]">
                      ACTIVE WEEKS
                    </div>
                    <div className="mt-1 text-lg font-bold text-white">
                      {progress.activityReport.diversity.explorerEnrichment
                        .activeWeeks !== null
                        ? `${progress.activityReport.diversity.explorerEnrichment.activeWeeks} wks`
                        : "rpc-direct"}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-3.5">
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                    <span className="text-[#9a96ad]">Held Ink Assets:</span>
                    {progress.activityReport.diversity.heldSymbols.length >
                    0 ? (
                      progress.activityReport.diversity.heldSymbols.map(
                        (sym) => (
                          <span
                            key={sym}
                            className="rounded-[2px] border border-[#7C5CD6]/40 bg-[#171326] px-2 py-0.5 text-[#E8DEFF]"
                          >
                            {sym}
                          </span>
                        )
                      )
                    ) : (
                      <span className="text-[#9a96ad]">
                        Native ETH only (no ERC-20 reserves held)
                      </span>
                    )}
                  </div>

                  <Link
                    href="/routine?focus=swap#swap"
                    className="font-mono text-xs font-semibold text-[#CBB8F9] hover:text-white"
                  >
                    Wrap / Swap →
                  </Link>
                </div>

                {progress.indexerMode === "rpc-direct" && (
                  <p className="mt-3 font-mono text-[11px] text-[#9a96ad]">
                    RPC-direct mode active (explorer history key unset) —
                    historical active weeks and unique contract counts are kept
                    honest and never fabricated.
                  </p>
                )}
              </InteractiveGlowCard>
            </div>
          </section>

          {/* Mandatory Footer Disclaimer */}
          <footer className="border-t border-white/10 pt-6 font-mono text-xs text-[#9a96ad]">
            {INKMAXXING_DISCLAIMER}
          </footer>
        </>
      )}
    </div>
  );
}
