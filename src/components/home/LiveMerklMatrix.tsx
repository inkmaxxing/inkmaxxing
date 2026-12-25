"use client";

import { ArrowDownRight, ExternalLink, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { DecodeText } from "@/components/motion/DecodeText";
import { InteractiveGlowCard } from "@/components/motion/InteractiveGlowCard";
import { OdometerNumber } from "@/components/motion/OdometerNumber";
import { VERIFIED_ECOSYSTEM_PROTOCOLS } from "@/lib/ink/constants";
import type { MerklOpportunity } from "@/lib/ink/types";

type MatrixFilter = "ALL" | "POINTS" | "LEND" | "BORROW" | "POOL";

interface LiveMerklMatrixProps {
  opportunities: MerklOpportunity[];
  loading?: boolean;
  onSelectAssetForRoutine?: (symbol: string) => void;
}

const FILTERS: readonly { id: MatrixFilter; label: string }[] = [
  { id: "ALL", label: "ALL LIVE" },
  { id: "POINTS", label: "TYDRO POINTS" },
  { id: "LEND", label: "LEND" },
  { id: "BORROW", label: "BORROW" },
  { id: "POOL", label: "POOL" },
];

function formatUsdCompact(value: number): string {
  if (value >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}K`;
  return `$${Math.round(value)}`;
}

function inferRoutineSymbol(opp: MerklOpportunity): string {
  const symbols = opp.inputTokens.map((t) => t.symbol);
  const supported = ["WETH", "USDC", "USD₮0", "USDG", "kBTC", "USDe"];
  for (const sym of symbols) {
    const match = supported.find(
      (s) => s.toLowerCase() === sym.toLowerCase()
    );
    if (match) return match;
  }
  const upper = opp.name.toUpperCase();
  if (upper.includes("KBTC")) return "kBTC";
  if (upper.includes("USDC")) return "USDC";
  if (upper.includes("USDG")) return "USDG";
  if (upper.includes("USDE")) return "USDe";
  if (upper.includes("USDT") || upper.includes("USD₮0")) return "USD₮0";
  return "WETH";
}

function ChromaticPoolEmblem({
  isPoints,
  isKbtc,
  action,
}: {
  isPoints: boolean;
  isKbtc: boolean;
  action: string;
}) {
  const accentA = isKbtc ? "#FF6B4A" : isPoints ? "#A486EE" : "#3B82F6";
  const accentB = isKbtc ? "#FF5FA2" : "#3DF57B";

  return (
    <svg
      viewBox="0 0 44 44"
      className="h-10 w-10 shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={`g-${action}-${isPoints ? "p" : "n"}-${isKbtc ? "k" : "s"}`}
          x1="0%"
          y1="0%"
          x2="100%"
          y2="100%"
        >
          <stop offset="0%" stopColor={accentA} />
          <stop offset="100%" stopColor={accentB} />
        </linearGradient>
      </defs>
      <rect
        x="1"
        y="1"
        width="42"
        height="42"
        rx="4"
        fill="#0C0B12"
        stroke="rgba(196,176,248,0.2)"
      />
      <polygon
        points="22,7 35,14.5 35,29.5 22,37 9,29.5 9,14.5"
        fill="none"
        stroke={`url(#g-${action}-${isPoints ? "p" : "n"}-${isKbtc ? "k" : "s"})`}
        strokeWidth="1.8"
      />
      <circle
        cx="22"
        cy="22"
        r="5.5"
        fill={`url(#g-${action}-${isPoints ? "p" : "n"}-${isKbtc ? "k" : "s"})`}
        opacity="0.9"
      />
      <circle cx="22" cy="22" r="2.2" fill="#0B0A10" />
    </svg>
  );
}

export function LiveMerklMatrix({
  opportunities,
  loading = false,
  onSelectAssetForRoutine,
}: LiveMerklMatrixProps) {
  const [filter, setFilter] = useState<MatrixFilter>("ALL");

  const liveOpportunities = useMemo(
    () => opportunities.filter((o) => o.status === "LIVE"),
    [opportunities]
  );

  const filtered = useMemo(() => {
    return liveOpportunities.filter((opp) => {
      if (filter === "POINTS") return opp.isTydroInkPoints;
      if (filter === "LEND") return opp.action === "LEND";
      if (filter === "BORROW") return opp.action === "BORROW";
      if (filter === "POOL") {
        return opp.action === "POOL" || opp.action === "HOLD";
      }
      return true;
    });
  }, [liveOpportunities, filter]);

  const maxRate = useMemo(
    () => Math.max(8, ...filtered.map((o) => o.displayRatePct ?? 0)),
    [filtered]
  );

  const totalLiveTvl = useMemo(
    () => liveOpportunities.reduce((acc, o) => acc + o.tvlUsd, 0),
    [liveOpportunities]
  );

  const pointsCampaignCount = useMemo(
    () => liveOpportunities.filter((o) => o.isTydroInkPoints).length,
    [liveOpportunities]
  );

  return (
    <section
      id="merkl-live"
      className="w-full scroll-mt-24 border-b border-white/10 py-16 sm:py-24"
    >
      <div className="mx-auto w-full max-w-[1480px] px-4 sm:px-6 lg:px-10">
        {/* Header Row */}
        <div className="flex flex-wrap items-end justify-between gap-6 border-b border-white/10 pb-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#3df57b]">
              02 · LIVE TYDRO ON-CHAIN APY & MERKL V4 MULTIPLIERS
            </p>
            <DecodeText
              as="h2"
              text="VERIFIED INK 57073 *YIELD & POINTS MATRIX.*"
              className="mt-2 font-display text-2xl font-extrabold uppercase leading-tight text-white sm:text-4xl"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
            <div className="recessed-cell rounded-[3px] px-4 py-2.5">
              <div className="text-[10px] text-[#9a96ad]">LIVE CAMPAIGNS</div>
              <div className="mt-0.5 text-lg font-bold text-white">
                <OdometerNumber value={liveOpportunities.length} />
              </div>
            </div>
            <div className="recessed-cell rounded-[3px] px-4 py-2.5">
              <div className="text-[10px] text-[#9a96ad]">TYDROINKPOINTS</div>
              <div className="mt-0.5 text-lg font-bold text-[#CBB8F9]">
                <OdometerNumber value={pointsCampaignCount} />
              </div>
            </div>
            <div className="recessed-cell rounded-[3px] px-4 py-2.5">
              <div className="text-[10px] text-[#9a96ad]">TRACKED TVL</div>
              <div className="mt-0.5 text-lg font-bold text-[#3df57b]">
                <OdometerNumber value={formatUsdCompact(totalLiveTvl)} />
              </div>
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-[3px] border border-white/12 bg-[#0C0B12] p-1">
            {FILTERS.map((item) => {
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`cursor-pointer rounded-[2px] px-3.5 py-1.5 font-mono text-xs font-semibold uppercase tracking-wider transition ${
                    active
                      ? "bg-[#FFFFFF] text-[#0B0A10]"
                      : "bg-[#151320] text-[#c8c4d8] hover:bg-[#1d1a2c] hover:text-white"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <span className="font-mono text-xs text-[#9a96ad]">
            Showing <strong className="text-white">{filtered.length}</strong>{" "}
            live Ink 57073 pools · Live Tydro PoolDataProvider APYs + Merkl v4
            points
          </span>
        </div>

        {/* Widescreen 3-Col Campaign Grid */}
        {loading && liveOpportunities.length === 0 ? (
          <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-56 animate-pulse rounded-[4px] border border-white/10 bg-[#111019]"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-8 rounded-[4px] border border-white/10 bg-[#111019] p-8 text-center font-mono text-xs text-[#9a96ad]">
            No live Merkl campaigns matched the selected filter right now.
          </div>
        ) : (
          <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.slice(0, 12).map((opp) => {
              const hasRate =
                opp.displayRatePct !== null && opp.displayRateLabel !== null;
              const rateWidth = hasRate
                ? Math.max(
                    12,
                    Math.min(
                      100,
                      Math.round(((opp.displayRatePct ?? 0) / maxRate) * 100)
                    )
                  )
                : 44;
              const routineSym = inferRoutineSymbol(opp);
              const showLendSplit =
                opp.action === "LEND" &&
                (opp.nativeSupplyApyPct ?? 0) > 0 &&
                opp.merklAprPct > 0;

              return (
                <InteractiveGlowCard
                  key={opp.id}
                  className="flex flex-col justify-between rounded-[4px] p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <ChromaticPoolEmblem
                          isPoints={opp.isTydroInkPoints}
                          isKbtc={opp.isKbtcRelated}
                          action={opp.action}
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-[2px] border border-[#C4B0F8]/24 bg-[#171326] px-2 py-0.5 font-mono text-[10px] text-[#CBB8F9]">
                              {opp.action}
                            </span>
                            <span className="font-mono text-[10px] text-[#9a96ad]">
                              {opp.protocolName}
                            </span>
                          </div>
                          <h3 className="mt-1 truncate font-display text-sm font-bold text-white">
                            {opp.name}
                          </h3>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        {hasRate ? (
                          <>
                            <div
                              className={`font-mono text-xl font-bold ${
                                opp.displayRateLabel === "Borrow APY"
                                  ? "text-[#ff6b4a]"
                                  : "text-[#3df57b]"
                              }`}
                            >
                              <OdometerNumber
                                value={`${(opp.displayRatePct ?? 0).toFixed(2)}%`}
                              />
                            </div>
                            <div className="font-mono text-[10px] uppercase text-[#9a96ad]">
                              {opp.displayRateLabel}
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="inline-flex items-center gap-1 rounded-[2px] border border-[#7C5CD6]/50 bg-[#171326] px-2 py-1 font-mono text-[11px] font-semibold text-[#CBB8F9]">
                              <Sparkles className="h-3 w-3 text-[#A486EE]" />
                              <span>POINTS</span>
                            </div>
                            <div className="mt-1 font-mono text-[10px] uppercase text-[#9a96ad]">
                              CAMPAIGN
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Explicit Supply APY + Merkl APR split when both are live */}
                    {showLendSplit && (
                      <div className="recessed-cell mt-3 rounded-[2px] px-3 py-1.5 font-mono text-[11px] text-[#CBB8F9]">
                        {(opp.nativeSupplyApyPct ?? 0).toFixed(2)}% Supply APY +{" "}
                        {opp.merklAprPct.toFixed(2)}% Merkl APR
                      </div>
                    )}

                    {/* TVL & Live Daily Incentive / Points Row */}
                    <div className="mt-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#9a96ad]">
                        <span>TVL {formatUsdCompact(opp.tvlUsd)}</span>
                        {opp.dailyIncentiveUsd > 0 ? (
                          <span className="text-white/90">
                            Daily {formatUsdCompact(opp.dailyIncentiveUsd)}
                          </span>
                        ) : (
                          <span className="truncate font-semibold text-[#CBB8F9]">
                            {opp.incentiveLabel ?? "Points Campaign"}
                          </span>
                        )}
                      </div>
                      <div className="h-1 w-full overflow-hidden bg-white/10">
                        <div
                          className="h-full bg-gradient-to-r from-[#3b82f6] via-[#3df57b] to-[#CBB8F9] transition-all duration-500"
                          style={{ width: `${rateWidth}%` }}
                        />
                      </div>
                    </div>

                    {/* Badges */}
                    <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                      {opp.incentiveLabel && (
                        <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#7C5CD6]/45 bg-[#171326] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#CBB8F9]">
                          <Sparkles className="h-2.5 w-2.5 text-[#3df57b]" />
                          {opp.incentiveLabel}
                        </span>
                      )}
                      {opp.isKbtcRelated && (
                        <span className="rounded-[2px] border border-[#ff6b4a]/45 bg-[#1d1113] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#ffd1c5]">
                          25% kBTC Boost
                        </span>
                      )}
                      {opp.inputTokens.slice(0, 2).map((tok) => (
                        <span
                          key={`${opp.id}-${tok.address}`}
                          className="rounded-[2px] border border-white/10 bg-[#0C0B12] px-2 py-0.5 font-mono text-[10px] text-[#b8b8ca]"
                        >
                          {tok.symbol}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Action Row */}
                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/8 pt-3.5">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectAssetForRoutine?.(routineSym);
                        document
                          .getElementById("routine-console")
                          ?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }}
                      className="pill-cta-white inline-flex cursor-pointer items-center gap-1.5 px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider"
                    >
                      <span>Load {routineSym} in Routine</span>
                      <ArrowDownRight className="h-3.5 w-3.5" />
                    </button>

                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#9a96ad]">
                      0% FEE
                    </span>
                  </div>
                </InteractiveGlowCard>
              );
            })}
          </div>
        )}

        {/* Single Verified Ecosystem Protocols Footer Bar */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-[4px] border border-[#C4B0F8]/15 bg-[#111019] px-5 py-4">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#CBB8F9]">
              Verified Ecosystem Protocols
            </p>
            <p className="mt-0.5 text-xs text-[#9a96ad]">
              Direct official protocol homepages on Ink Mainnet (57073).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {VERIFIED_ECOSYSTEM_PROTOCOLS.map((protocol) => (
              <a
                key={protocol.name}
                href={protocol.href}
                target="_blank"
                rel="noreferrer"
                className="glass-circle inline-flex items-center gap-1.5 px-3.5 py-1.5 font-mono text-xs font-medium text-white"
              >
                <span>{protocol.name}</span>
                <ExternalLink className="h-3 w-3 text-[#CBB8F9]" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
