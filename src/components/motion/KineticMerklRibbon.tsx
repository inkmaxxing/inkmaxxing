"use client";

import type { MerklOpportunity } from "@/lib/ink/types";

interface KineticMerklRibbonProps {
  opportunities: MerklOpportunity[];
  onSelectAsset?: (symbol: string) => void;
}

function formatTvl(tvl: number): string {
  if (tvl >= 1_000_000_000) return `$${(tvl / 1_000_000_000).toFixed(2)}B`;
  if (tvl >= 1_000_000) return `$${(tvl / 1_000_000).toFixed(1)}M`;
  if (tvl >= 1_000) return `$${(tvl / 1_000).toFixed(0)}K`;
  return `$${Math.round(tvl)}`;
}

function resolvePrimarySymbol(opp: MerklOpportunity): string {
  const first = opp.inputTokens[0]?.symbol;
  if (first) return first;
  const upper = opp.name.toUpperCase();
  if (upper.includes("KBTC")) return "kBTC";
  if (upper.includes("USDC")) return "USDC";
  if (upper.includes("WETH") || upper.includes("ETH")) return "WETH";
  if (upper.includes("USDE")) return "USDe";
  if (upper.includes("USDG")) return "USDG";
  return "WETH";
}

export function KineticMerklRibbon({
  opportunities,
  onSelectAsset,
}: KineticMerklRibbonProps) {
  const liveItems = opportunities
    .filter((o) => o.status === "LIVE")
    .slice(0, 14);

  if (liveItems.length === 0) {
    return (
      <div className="w-full border-y border-white/10 bg-[#0C0B12] px-4 py-3 text-center font-mono text-[11px] uppercase tracking-[0.16em] text-[#9a96ad]">
        INK MAINNET 57073 LIVE TYDRO & MERKL V4 FEED · SYNCING CAMPAIGNS · 0% PLATFORM FEE
      </div>
    );
  }

  const handleClick = (opp: MerklOpportunity) => {
    const sym = resolvePrimarySymbol(opp);
    onSelectAsset?.(sym);
    const el = document.getElementById("routine-console");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const renderTrack = (trackId: string, ariaHidden?: boolean) => (
    <div
      key={trackId}
      aria-hidden={ariaHidden}
      className="flex shrink-0 items-center"
    >
      {liveItems.map((opp, idx) => {
        const hasRate =
          opp.displayRatePct !== null && opp.displayRateLabel !== null;
        return (
          <div key={`${trackId}-${opp.id}`} className="flex items-center">
            <button
              type="button"
              tabIndex={ariaHidden ? -1 : undefined}
              onClick={() => handleClick(opp)}
              className="inline-flex cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-[3px] px-3.5 py-1 font-mono text-xs transition hover:bg-[#151320]"
            >
              <span className="font-display text-[12px] font-bold text-white">
                {opp.name}
              </span>
              {hasRate ? (
                <span
                  className={`font-semibold ${
                    opp.displayRateLabel === "Borrow APY"
                      ? "text-[#ff6b4a]"
                      : "text-[#3df57b]"
                  }`}
                >
                  {(opp.displayRatePct ?? 0).toFixed(2)}% {opp.displayRateLabel}
                </span>
              ) : (
                <span className="font-semibold text-[#CBB8F9]">
                  {opp.incentiveLabel ?? "Points Campaign"}
                </span>
              )}
              <span className="text-[#9a96ad]">TVL {formatTvl(opp.tvlUsd)}</span>
              {opp.incentiveLabel && hasRate && (
                <span className="rounded-[2px] border border-[#7C5CD6]/45 bg-[#171326] px-2 py-0.5 text-[10px] font-semibold text-[#CBB8F9]">
                  {opp.incentiveLabel}
                </span>
              )}
              {opp.isKbtcRelated && (
                <span className="rounded-[2px] border border-[#ff6b4a]/45 bg-[#1e1213] px-2 py-0.5 text-[10px] font-semibold text-[#ffd1c5]">
                  25% kBTC Boost
                </span>
              )}
            </button>

            <span className="select-none px-3 font-mono text-[10px] tracking-[0.14em] text-[#A486EE]">
              {idx % 2 === 0 ? "◆ 0% PLATFORM FEE" : "◆ INK 57073 LIVE"}
            </span>
          </div>
        );
      })}
    </div>
  );

  return (
    <div
      aria-label="Live Ink 57073 Tydro and Merkl v4 campaign ribbon"
      className="inkmax-marquee-wrap relative w-full overflow-hidden border-y border-white/10 bg-[#0C0B12] py-3"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#A486EE]/45 to-transparent"
      />
      <div className="inkmax-marquee-track">
        {renderTrack("a")}
        {renderTrack("b", true)}
      </div>
    </div>
  );
}
