"use client";

import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Layers,
  Sparkles,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { useAccount, useChainId, useSwitchChain } from "wagmi";
import { ThermalChromeArtifact } from "@/components/artifacts/ThermalChromeArtifact";
import {
  type ChromaticMood,
  ChromaticStage,
} from "@/components/chrome/ChromaticStage";
import { TopNav } from "@/components/chrome/TopNav";
import { useWalletConnectModal } from "@/components/chrome/WalletConnectModal";
import { LiveMerklMatrix } from "@/components/home/LiveMerklMatrix";
import { ScoringAnatomyAndTrust } from "@/components/home/ScoringAnatomyAndTrust";
import { DecodeText } from "@/components/motion/DecodeText";
import { InteractiveGlowCard } from "@/components/motion/InteractiveGlowCard";
import { KineticMerklRibbon } from "@/components/motion/KineticMerklRibbon";
import { OdometerNumber } from "@/components/motion/OdometerNumber";
import { SideTelemetryRail } from "@/components/motion/SideTelemetryRail";
import { RoutineConsole } from "@/components/routine/RoutineConsole";
import { INK_CHAIN_ID, INKMAXXING_DISCLAIMER } from "@/lib/ink/constants";
import { MAXXING_TIERS } from "@/lib/ink/tiers";
import type { MerklOpportunity } from "@/lib/ink/types";

interface ChainStatusSummary {
  chainId: number;
  blockNumber: number | null;
  tydroReserveCount: number;
  merklLiveCampaigns: number | null;
  merklTydroPointsCampaigns: number | null;
}

interface MerklOpportunitiesResponse {
  items: MerklOpportunity[];
}

const HOW_TO_MAXX_STEPS = [
  {
    num: "01",
    title: "Connect wallet on Ink Mainnet (57073).",
    detail:
      "Sign directly from your own browser wallet — keys never leave your device and platform fees are 0%.",
    href: "/progress",
    cta: "Check Progress",
  },
  {
    num: "02",
    title:
      "Run Daily Routine: InkGM → Tydro (as desired) → Merkl claims → wrap/swap diversity.",
    detail:
      "Execute verified Ink Mainnet calls with live Health Factor guardrails and direct MerklDistributor proofs.",
    href: "/routine",
    cta: "Open Routine",
  },
  {
    num: "03",
    title: "Check Progress for Maxxing Tier + next actions.",
    detail:
      "Track your progression from Tier 0 (Not Maxxing) to Tier 4 (Ultra Maxxing) with live on-chain receipts.",
    href: "/progress",
    cta: "View Maxxing Tier",
  },
] as const;

export function ReadinessDeckExperience() {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [previewTierLevel, setPreviewTierLevel] = useState<number>(4);
  const [routineAsset, setRoutineAsset] = useState<string | undefined>(
    undefined
  );

  const { address: connectedAddress, isConnected } = useAccount();
  const chainId = useChainId();
  const { openWalletModal, isConnecting } = useWalletConnectModal();
  const { switchChain, isPending: isSwitching } = useSwitchChain();

  const isWrongChain = mounted && isConnected && chainId !== INK_CHAIN_ID;
  const isReadyConnected =
    mounted && isConnected && Boolean(connectedAddress) && !isWrongChain;

  const { data: chainStatus } = useQuery<ChainStatusSummary>({
    queryKey: ["inkmaxxing-chain-status-home"],
    refetchInterval: 20_000,
    queryFn: async () => {
      const res = await fetch("/api/chain-status", { cache: "no-store" });
      if (!res.ok) throw new Error("chain-status unavailable");
      return (await res.json()) as ChainStatusSummary;
    },
  });

  const { data: merklData, isLoading: merklLoading } =
    useQuery<MerklOpportunitiesResponse>({
      queryKey: ["inkmaxxing-merkl-opportunities-home"],
      staleTime: 60_000,
      queryFn: async () => {
        const res = await fetch("/api/merkl/opportunities", {
          cache: "no-store",
        });
        if (!res.ok) throw new Error("merkl opportunities unavailable");
        return (await res.json()) as MerklOpportunitiesResponse;
      },
    });

  const liveOpportunities = merklData?.items ?? [];
  const activeTierPreview =
    MAXXING_TIERS[previewTierLevel] ?? MAXXING_TIERS[4];

  const stageMood: ChromaticMood =
    previewTierLevel >= 4
      ? "prism"
      : previewTierLevel >= 2
        ? "violet"
        : "obsidian";

  const shaderEnergy = 0.22 + previewTierLevel * 0.19;

  const handleHeroConnect = () => {
    if (isWrongChain) {
      switchChain({ chainId: INK_CHAIN_ID });
      return;
    }
    openWalletModal();
  };

  return (
    <ChromaticStage mood={stageMood}>
      <TopNav />
      <SideTelemetryRail blockNumber={chainStatus?.blockNumber} />

      <main className="w-full">
        {/* =============================================================== */}
        {/* BAND 1: WIDESCREEN 12-COL HERO + 5 MAXXING TIERS STAGE          */}
        {/* =============================================================== */}
        <section
          id="deck-hero"
          className="mx-auto w-full max-w-[1480px] scroll-mt-24 px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:px-10 lg:pb-24"
        >
          <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Left 7 Cols: Brand Hero Copy + CTAs + Live Telemetry */}
            <div className="space-y-6 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-[3px] border border-[#C4B0F8]/22 bg-[#111019] px-3.5 py-1.5 font-mono text-[11px] tracking-[0.12em] text-[#CBB8F9]">
                <Sparkles className="h-3.5 w-3.5 text-[#3df57b]" />
                <span>INK MAINNET 57073 · NON-CUSTODIAL · 0% FEE</span>
              </div>

              <DecodeText
                as="h1"
                onMount
                speed={14}
                text={"INK AIRDROP\n*MAXIMIZING* DECK."}
                className="font-display font-extrabold uppercase leading-[1.02] tracking-[-0.03em] text-white text-[clamp(2.5rem,5vw,4.5rem)]"
              />

              <div className="max-w-2xl space-y-2 text-sm leading-relaxed text-[#CFC9DF] sm:text-base">
                <p>
                  INKMAXXING is a non-custodial airdrop maximizer for the Ink
                  ecosystem.
                </p>
                <p>
                  Connect your wallet, run verified daily routines, and track
                  your Maxxing Tier on Progress.
                </p>
                <p className="text-[#9a96ad]">
                  Keys never leave your wallet. 0% platform fee. Everything
                  signs on Ink Mainnet (57073).
                </p>
              </div>

              {/* Hero CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {isReadyConnected && connectedAddress ? (
                  <Link
                    href="/progress"
                    className="pill-cta-white inline-flex h-12 items-center gap-2 px-6 font-mono text-xs font-bold uppercase tracking-wider"
                  >
                    <CheckCircle2 className="h-4 w-4 text-[#7C5CD6]" />
                    <span>
                      Connected ({connectedAddress.slice(0, 6)}…
                      {connectedAddress.slice(-4)}) · View Progress
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : isWrongChain ? (
                  <button
                    type="button"
                    disabled={isSwitching}
                    onClick={handleHeroConnect}
                    className="pill-cta-white inline-flex h-12 cursor-pointer items-center gap-2 px-6 font-mono text-xs font-bold uppercase tracking-wider disabled:opacity-50"
                  >
                    <AlertTriangle className="h-4 w-4 text-[#7C5CD6]" />
                    <span>
                      {isSwitching ? "Switching…" : "Switch to Ink 57073"}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isConnecting || !mounted}
                    onClick={handleHeroConnect}
                    className="pill-cta-white inline-flex h-12 cursor-pointer items-center gap-2 px-6 font-mono text-xs font-bold uppercase tracking-wider disabled:opacity-50"
                  >
                    <Wallet className="h-4 w-4" />
                    <span>
                      {isConnecting ? "Connecting…" : "Connect Wallet"}
                    </span>
                  </button>
                )}

                <Link
                  href="/routine"
                  className="glass-circle inline-flex h-12 items-center gap-2 px-6 font-mono text-xs font-semibold uppercase tracking-wider text-white"
                >
                  <span>Open Routine</span>
                  <ArrowRight className="h-4 w-4 text-[#CBB8F9]" />
                </Link>

                <Link
                  href="/progress"
                  className="glass-circle inline-flex h-12 items-center gap-2 px-6 font-mono text-xs font-semibold uppercase tracking-wider text-[#CBB8F9] hover:text-white"
                >
                  <Layers className="h-4 w-4" />
                  <span>Progress</span>
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1 font-mono text-xs text-[#9a96ad]">
                <span>Direct Ink 57073 RPC + Merkl v4 telemetry</span>
                <span className="text-white/20">·</span>
                <a
                  href="/api/proof.json"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#CBB8F9] underline decoration-[rgba(203,184,249,0.4)] underline-offset-4 hover:text-white"
                >
                  <span>Live proof.json</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              {/* 4-Tile Live Ink Mainnet Telemetry Strip */}
              <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
                <div className="recessed-cell rounded-[3px] p-3.5">
                  <div className="font-mono text-[10px] tracking-wider text-[#9a96ad]">
                    LIVE INK BLOCK
                  </div>
                  <div className="mt-1 font-mono text-base font-bold text-[#3df57b] sm:text-lg">
                    {chainStatus?.blockNumber ? (
                      <OdometerNumber
                        value={`#${chainStatus.blockNumber.toLocaleString("en-US")}`}
                      />
                    ) : (
                      "SYNCING"
                    )}
                  </div>
                </div>

                <div className="recessed-cell rounded-[3px] p-3.5">
                  <div className="font-mono text-[10px] tracking-wider text-[#9a96ad]">
                    TYDRO RESERVES
                  </div>
                  <div className="mt-1 font-mono text-base font-bold text-white sm:text-lg">
                    <OdometerNumber
                      value={chainStatus?.tydroReserveCount ?? 14}
                    />
                  </div>
                </div>

                <div className="recessed-cell rounded-[3px] p-3.5">
                  <div className="font-mono text-[10px] tracking-wider text-[#9a96ad]">
                    LIVE MERKL POOLS
                  </div>
                  <div className="mt-1 font-mono text-base font-bold text-[#CBB8F9] sm:text-lg">
                    <OdometerNumber
                      value={
                        chainStatus?.merklLiveCampaigns ??
                        liveOpportunities.length
                      }
                    />
                  </div>
                </div>

                <div className="recessed-cell rounded-[3px] p-3.5">
                  <div className="font-mono text-[10px] tracking-wider text-[#9a96ad]">
                    PLATFORM FEE
                  </div>
                  <div className="mt-1 font-mono text-base font-bold text-white sm:text-lg">
                    0%
                  </div>
                </div>
              </div>
            </div>

            {/* Right 5 Cols: Interactive 3D Chrome Showcase + 5 Maxxing Tiers Preview */}
            <div className="lg:col-span-5">
              <InteractiveGlowCard
                halftone
                className="rounded-[4px] p-5 sm:p-7"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#CBB8F9]">
                    MAXXING TIERS · TIER 0 → TIER 4
                  </span>
                  <span className="rounded-[2px] border border-[#7C5CD6]/50 bg-[#171326] px-2.5 py-1 font-mono text-[10.5px] font-semibold text-white">
                    TIER {activeTierPreview.level}
                  </span>
                </div>

                <div className="my-2 flex flex-col items-center justify-center">
                  <ThermalChromeArtifact
                    variant={activeTierPreview.artifactVariant}
                    energy={shaderEnergy}
                    className="h-60 w-60 sm:h-68 sm:w-68"
                  />
                  <span className="font-mono text-[10px] tracking-[0.16em] text-[#9a96ad]">
                    INTERACTIVE 3D STAGE · LEVEL {activeTierPreview.level} OF 4
                  </span>
                </div>

                {/* Stepped Progression Bar */}
                <div className="mt-2 grid grid-cols-5 gap-1.5">
                  {MAXXING_TIERS.map((tier) => {
                    const active = tier.level <= previewTierLevel;
                    return (
                      <div
                        key={tier.level}
                        className={`h-1.5 rounded-[1px] transition-all duration-300 ${
                          active
                            ? tier.level === 4
                              ? "bg-gradient-to-r from-[#3b82f6] via-[#3df57b] to-[#CBB8F9]"
                              : "bg-[#A486EE]"
                            : "bg-white/10"
                        }`}
                      />
                    );
                  })}
                </div>

                {/* Tier Description Card */}
                <div className="recessed-cell mt-4 rounded-[3px] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <DecodeText
                      as="div"
                      triggerKey={activeTierPreview.level}
                      speed={11}
                      text={`TIER ${activeTierPreview.level} — ${activeTierPreview.name.toUpperCase()}`}
                      className="font-display text-base font-bold text-white"
                    />
                    <Link
                      href="/progress"
                      className="font-mono text-[11px] text-[#CBB8F9] hover:text-white"
                    >
                      Check mine →
                    </Link>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#9a96ad]">
                    {activeTierPreview.tagline}
                  </p>
                </div>

                {/* 5 Maxxing Tier Preview Controls */}
                <div className="mt-4 flex flex-wrap gap-1 rounded-[3px] border border-white/10 bg-[#0B0A10] p-1">
                  {MAXXING_TIERS.map((tier) => {
                    const selected = tier.level === previewTierLevel;
                    return (
                      <button
                        key={tier.level}
                        type="button"
                        onClick={() => setPreviewTierLevel(tier.level)}
                        className={`cursor-pointer rounded-[2px] px-2.5 py-1.5 font-mono text-[10.5px] font-semibold transition ${
                          selected
                            ? "bg-[#FFFFFF] text-[#0B0A10]"
                            : "bg-[#151320] text-[#c4c0d4] hover:bg-[#1d1a2c] hover:text-white"
                        }`}
                      >
                        T{tier.level} · {tier.name.replace(" Maxxing", "")}
                      </button>
                    );
                  })}
                </div>
              </InteractiveGlowCard>
            </div>
          </div>
        </section>

        {/* =============================================================== */}
        {/* BAND 2: FULL-BLEED KINETIC LIVE MERKL RIBBON                    */}
        {/* =============================================================== */}
        <KineticMerklRibbon
          opportunities={liveOpportunities}
          onSelectAsset={(sym) => setRoutineAsset(sym)}
        />

        {/* =============================================================== */}
        {/* BAND 2.5: COMPACT "HOW TO MAXX" 3-STEP GUIDE BAND               */}
        {/* =============================================================== */}
        <section
          aria-label="How to Maxx on Ink"
          className="w-full border-b border-white/10 bg-[#0C0B12] py-12 sm:py-16"
        >
          <div className="mx-auto w-full max-w-[1480px] px-4 sm:px-6 lg:px-10">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#CBB8F9]">
                  HOW TO MAXX
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
                  Three steps to build verified Ink Mainnet density.
                </h2>
              </div>
              <span className="font-mono text-xs text-[#9a96ad]">
                Non-custodial · Client-signed · 0% platform fee
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {HOW_TO_MAXX_STEPS.map((step) => (
                <InteractiveGlowCard
                  key={step.num}
                  className="flex flex-col justify-between rounded-[4px] p-5 sm:p-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-[3px] border border-[#7C5CD6]/50 bg-[#171326] font-mono text-xs font-bold text-[#CBB8F9]">
                        {step.num}
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#9a96ad]">
                        STEP {step.num}
                      </span>
                    </div>
                    <h3 className="mt-4 font-display text-base font-bold leading-snug text-white">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#9a96ad]">
                      {step.detail}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-white/8 pt-3">
                    <Link
                      href={step.href}
                      className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#CBB8F9] transition hover:text-white"
                    >
                      <span>{step.cta}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </InteractiveGlowCard>
              ))}
            </div>
          </div>
        </section>

        {/* =============================================================== */}
        {/* BAND 3: LIVE MERKL V4 + TYDRO ON-CHAIN RATES OPPORTUNITY GRID   */}
        {/* =============================================================== */}
        <LiveMerklMatrix
          opportunities={liveOpportunities}
          loading={merklLoading}
          onSelectAssetForRoutine={(sym) => setRoutineAsset(sym)}
        />

        {/* =============================================================== */}
        {/* BAND 4 & 5: MAXXING TIER ANATOMY + NON-CUSTODIAL COMPARISON     */}
        {/* =============================================================== */}
        <ScoringAnatomyAndTrust />

        {/* =============================================================== */}
        {/* BAND 6: NON-CUSTODIAL 1-CLICK DAILY ROUTINE CONSOLE             */}
        {/* =============================================================== */}
        <section
          id="routine-console"
          className="w-full scroll-mt-24 py-16 sm:py-24"
        >
          <div className="mx-auto w-full max-w-[1480px] px-4 sm:px-6 lg:px-10">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#3df57b]">
                  05 · CLIENT-SIGNED EXECUTION DECK
                </p>
                <DecodeText
                  as="h2"
                  text="1-CLICK DAILY *ROUTINE CONSOLE.*"
                  className="mt-2 font-display text-2xl font-extrabold uppercase leading-tight text-white sm:text-4xl"
                />
              </div>
              <p className="max-w-lg font-mono text-xs text-[#9a96ad]">
                Every transaction signs locally in your wallet on Ink Mainnet
                (57073) with 0% INKMAXXING platform fees.
              </p>
            </div>

            <RoutineConsole compact selectedAssetOverride={routineAsset} />
          </div>
        </section>

        {/* Global Footer */}
        <footer className="border-t border-white/10 bg-[#0B0A10] py-10">
          <div className="mx-auto flex w-full max-w-[1480px] flex-wrap items-center justify-between gap-4 px-4 font-mono text-xs text-[#9a96ad] sm:px-6 lg:px-10">
            <div className="flex items-center gap-3">
              <span className="font-display text-sm font-bold text-white">
                INKMAXXING
              </span>
              <span className="text-white/25">·</span>
              <span>INK MAINNET 57073 · NON-CUSTODIAL · 0% FEE</span>
            </div>
            <p className="text-[11px] text-[#9a96ad]">
              {INKMAXXING_DISCLAIMER}
            </p>
          </div>
        </footer>
      </main>
    </ChromaticStage>
  );
}
