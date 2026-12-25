"use client";

import {
  CheckCircle2,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { DecodeText } from "@/components/motion/DecodeText";
import { InteractiveGlowCard } from "@/components/motion/InteractiveGlowCard";
import { explorerAddressUrl, INK_CONTRACTS } from "@/lib/ink/constants";

const TIER_DIMENSIONS = [
  {
    id: "cadence",
    num: "01",
    tab: "01 INKGM CADENCE",
    title: "DAILY *INKGM* & VERIFIED NONCE DEPTH",
    tierSignal: "TIER 1 → TIER 4 DRIVER",
    contractLabel: "InkGM Verified Contract",
    contractAddress: INK_CONTRACTS.INK_GM,
    selectorNote: "0x85f080c2 lastGM(address) · 0xc0129d43 gm() · 0 ETH fee",
    signals: [
      { label: "First InkGM Check-In or Outgoing Nonce", tier: "Unlocks Tier 1" },
      { label: "Consistent Multi-Week Ink Activity", tier: "Supports Tier 2–3" },
      { label: "Fresh 72h InkGM + 50+ Verified Txs", tier: "Required for Tier 4" },
    ],
    summary:
      "Reads live eth_getTransactionCount, native ETH gas buffer, and verified InkGM lastGM timestamp directly from Ink Mainnet (57073) RPC.",
  },
  {
    id: "tydro",
    num: "02",
    tab: "02 TYDRO RESERVES",
    title: "14-RESERVE COLLATERAL & *HEALTH FACTOR*",
    tierSignal: "TIER 2 → TIER 4 DRIVER",
    contractLabel: "Tydro Pool & PoolDataProvider",
    contractAddress: INK_CONTRACTS.TYDRO_POOL,
    selectorNote: "getUserAccountData + 14× getReserveData + getAssetsPrices",
    signals: [
      { label: "Early Tydro Supply / Borrow Position ($25+)", tier: "Unlocks Tier 2" },
      { label: "Active Multi-Leg Collateral ($250+ & safe HF)", tier: "Unlocks Tier 3" },
      { label: "Deep Collateral ($5K+ or $1K+ with kBTC / multi-reserve)", tier: "Unlocks Tier 4" },
    ],
    summary:
      "Batches live oracle USD prices and on-chain ReserveData APYs across all 14 verified Ink Tydro reserves via Multicall3 with live Health Factor safety checks.",
  },
  {
    id: "merkl",
    num: "03",
    tab: "03 MERKL & KBTC BOOST",
    title: "SEASON 2 *KBTC +25%* & TYDROINKPOINTS",
    tierSignal: "TIER 2 → TIER 4 DRIVER",
    contractLabel: "Merkl Distributor v4",
    contractAddress: INK_CONTRACTS.MERKL_DISTRIBUTOR,
    selectorNote: "claim(users[], tokens[], amounts[], proofs[][])",
    signals: [
      { label: "Active TydroInkPoints Accrual on Merkl v4", tier: "Unlocks Tier 2" },
      { label: "Points Stream + kBTC +25% Season 2 Boost", tier: "Unlocks Tier 3" },
      { label: "100+ Live TydroInkPoints + Direct Claims", tier: "Required for Tier 4" },
    ],
    summary:
      "Queries live Merkl v4 user rewards and merges LIVE + POINT/PRETGE campaigns on chain 57073 to surface direct non-custodial claim proofs.",
  },
  {
    id: "diversity",
    num: "04",
    tab: "04 DIVERSITY & PROOF",
    title: "WRAP / SWAP DIVERSITY & *ON-CHAIN PROOF*",
    tierSignal: "DETERMINISTIC RECEIPT",
    contractLabel: "Tydro Price Oracle",
    contractAddress: INK_CONTRACTS.TYDRO_PRICE_ORACLE,
    selectorNote: "keccak256(chainId, address, blockNumber, tier, reserves)",
    signals: [
      { label: "Multi-Asset Ink Ecosystem Holdings", tier: "Broadens Density" },
      { label: "4-Primitive Breadth (Tx, InkGM, Tydro, Merkl)", tier: "Drives Tier 3–4" },
      { label: "Live Block Stamp + Deterministic Proof Hash", tier: "Verifiable Receipt" },
    ],
    summary:
      "Every connected Progress snapshot stamps the live Ink block number and deterministic keccak256 proofHash. Explorer history fields remain null when BLOCKSCOUT_API_KEY is unset.",
  },
] as const;

const COMPARISON_ROWS = [
  {
    dimension: "Key custody",
    inkmaxxing: "100% client-side (your wallet)",
    competitor: "Server hot keys → drain / rug risk",
  },
  {
    dimension: "Fees",
    inkmaxxing: "0% platform fee",
    competitor: "Extra swap & execution skims",
  },
  {
    dimension: "Transparency",
    inkmaxxing: "Live RPC + explorer proofs",
    competitor: "Opaque dashboards",
  },
  {
    dimension: "Claims",
    inkmaxxing: "Direct Merkl calls",
    competitor: "Relays / delays / fee splits",
  },
  {
    dimension: "Safety",
    inkmaxxing: "Health-factor checks before sign",
    competitor: "Blind loops / liquidation risk",
  },
  {
    dimension: "Minimum deposit",
    inkmaxxing: "No minimum — any wallet size works",
    competitor: "Minimum deposit required to activate",
  },
] as const;

function ArchitectureSchematicSvg({ activeIdx }: { activeIdx: number }) {
  const nodes = [
    {
      idx: 0,
      x: 34,
      y: 34,
      title: "INKGM",
      addr: "0x9F50…2d3F",
      color: "#CBB8F9",
    },
    {
      idx: 1,
      x: 266,
      y: 34,
      title: "TYDRO POOL",
      addr: "0x2816…FEbA",
      color: "#3DF57B",
    },
    {
      idx: 2,
      x: 34,
      y: 196,
      title: "MERKL V4",
      addr: "0x3Ef3…d9Ae",
      color: "#FF5FA2",
    },
    {
      idx: 3,
      x: 266,
      y: 196,
      title: "PRICE ORACLE",
      addr: "0x4758…56e1",
      color: "#3B82F6",
    },
  ];

  return (
    <svg
      viewBox="0 0 460 286"
      className="h-auto w-full"
      role="img"
      aria-label="INKMAXXING Ink 57073 on-chain contract telemetry schematic"
    >
      <defs>
        <linearGradient id="im-flow-line" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="45%" stopColor="#3DF57B" />
          <stop offset="100%" stopColor="#FF5FA2" />
        </linearGradient>
      </defs>

      <rect
        x="4"
        y="4"
        width="452"
        height="278"
        rx="4"
        fill="#0C0B12"
        stroke="rgba(255,255,255,0.1)"
      />

      <path
        d="M 186 64 L 230 64 L 230 116"
        fill="none"
        stroke={activeIdx === 0 ? "#CBB8F9" : "rgba(255,255,255,0.18)"}
        strokeWidth={activeIdx === 0 ? "2.2" : "1.2"}
      />
      <path
        d="M 274 64 L 230 64 L 230 116"
        fill="none"
        stroke={activeIdx === 1 ? "#3DF57B" : "rgba(255,255,255,0.18)"}
        strokeWidth={activeIdx === 1 ? "2.2" : "1.2"}
      />
      <path
        d="M 186 226 L 230 226 L 230 172"
        fill="none"
        stroke={activeIdx === 2 ? "#FF5FA2" : "rgba(255,255,255,0.18)"}
        strokeWidth={activeIdx === 2 ? "2.2" : "1.2"}
      />
      <path
        d="M 274 226 L 230 226 L 230 172"
        fill="none"
        stroke={activeIdx === 3 ? "#3B82F6" : "rgba(255,255,255,0.18)"}
        strokeWidth={activeIdx === 3 ? "2.2" : "1.2"}
      />

      <rect
        x="140"
        y="116"
        width="180"
        height="56"
        rx="4"
        fill="#151320"
        stroke="url(#im-flow-line)"
        strokeWidth="1.6"
      />
      <text
        x="230"
        y="140"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="11.5"
        fontWeight="700"
        fontFamily="monospace"
      >
        INKMAXXING 57073
      </text>
      <text
        x="230"
        y="158"
        textAnchor="middle"
        fill="#3DF57B"
        fontSize="9.5"
        fontFamily="monospace"
      >
        MULTICALL3 · TIER 0 → 4
      </text>

      {nodes.map((n) => {
        const isActive = n.idx === activeIdx;
        return (
          <g key={n.title}>
            <rect
              x={n.x}
              y={n.y}
              width="160"
              height="60"
              rx="4"
              fill={isActive ? "#171426" : "#111019"}
              stroke={isActive ? n.color : "rgba(255,255,255,0.12)"}
              strokeWidth={isActive ? "1.8" : "1"}
            />
            <rect
              x={n.x + 14}
              y={n.y + 18}
              width="7"
              height="7"
              rx="1"
              fill={n.color}
            />
            <text
              x={n.x + 28}
              y={n.y + 26}
              fill="#FFFFFF"
              fontSize="11.5"
              fontWeight="700"
              fontFamily="monospace"
            >
              {n.title}
            </text>
            <text
              x={n.x + 14}
              y={n.y + 46}
              fill="#9a96ad"
              fontSize="10"
              fontFamily="monospace"
            >
              {n.addr}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function ScoringAnatomyAndTrust() {
  const [activePillarIdx, setActivePillarIdx] = useState(0);
  const current = TIER_DIMENSIONS[activePillarIdx] ?? TIER_DIMENSIONS[0];

  return (
    <>
      {/* 03 · MAXXING TIER ANATOMY */}
      <section
        id="tier-anatomy"
        className="w-full scroll-mt-24 border-b border-white/10 py-16 sm:py-24"
      >
        <div className="mx-auto w-full max-w-[1480px] px-4 sm:px-6 lg:px-10">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#CBB8F9]">
                03 · MAXXING TIER ANATOMY
              </p>
              <DecodeText
                as="h2"
                text="HOW ACTIVITY ADVANCES *TIER 0 TO TIER 4.*"
                className="mt-2 font-display text-2xl font-extrabold uppercase leading-tight text-white sm:text-4xl"
              />
            </div>
            <p className="max-w-lg font-mono text-xs text-[#9a96ad]">
              Connected wallet activity advances across 5 deterministic density
              tiers (Not Maxxing → Ultra Maxxing) using live Ink Mainnet (57073)
              reads.
            </p>
          </div>

          {/* Segmented Dimension Tabs */}
          <div className="mt-6 inline-flex flex-wrap gap-1 rounded-[3px] border border-white/12 bg-[#0C0B12] p-1">
            {TIER_DIMENSIONS.map((p, idx) => {
              const active = idx === activePillarIdx;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActivePillarIdx(idx)}
                  className={`cursor-pointer rounded-[2px] px-3.5 py-1.5 font-mono text-xs font-semibold uppercase tracking-wider transition ${
                    active
                      ? "bg-[#FFFFFF] text-[#0B0A10]"
                      : "bg-[#151320] text-[#c8c4d8] hover:bg-[#1d1a2c] hover:text-white"
                  }`}
                >
                  {p.tab}
                </button>
              );
            })}
          </div>

          {/* 12-Col Widescreen Anatomy Stage */}
          <div className="mt-7 grid items-stretch gap-6 lg:grid-cols-12">
            {/* Left 6 Cols: Interactive Dimension Details */}
            <InteractiveGlowCard
              halftone
              className="flex flex-col justify-between rounded-[4px] p-6 sm:p-8 lg:col-span-6"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="rounded-[2px] border border-[#7C5CD6]/50 bg-[#171326] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#CBB8F9]">
                    DIMENSION {current.num} / 04
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#3df57b]">
                    {current.tierSignal}
                  </span>
                </div>

                <DecodeText
                  as="h3"
                  triggerKey={current.id}
                  speed={12}
                  text={current.title}
                  className="font-display text-xl font-bold uppercase leading-snug text-white sm:text-2xl"
                />

                <p className="text-sm leading-relaxed text-[#c8c4d8]">
                  {current.summary}
                </p>

                <div className="space-y-2 pt-2">
                  {current.signals.map((s) => (
                    <div
                      key={s.label}
                      className="recessed-cell flex items-center justify-between gap-3 rounded-[3px] px-4 py-3 font-mono text-xs"
                    >
                      <span className="text-white/95">{s.label}</span>
                      <span className="shrink-0 font-semibold text-[#CBB8F9]">
                        {s.tier}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-4 font-mono text-[11px]">
                <div>
                  <div className="text-[#9a96ad]">{current.contractLabel}</div>
                  <div className="text-white/90">{current.selectorNote}</div>
                </div>
                <a
                  href={explorerAddressUrl(current.contractAddress)}
                  target="_blank"
                  rel="noreferrer"
                  className="glass-circle inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[#CBB8F9] hover:text-white"
                >
                  <span>Verify on Explorer</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </InteractiveGlowCard>

            {/* Right 6 Cols: Architectural Contract Flow Schematic */}
            <InteractiveGlowCard className="flex flex-col justify-between rounded-[4px] p-6 sm:p-8 lg:col-span-6">
              <div className="mb-4 flex items-center justify-between gap-2 font-mono text-xs">
                <span className="text-[#CBB8F9]">
                  VERIFIED INK 57073 CONTRACT TOPOLOGY
                </span>
                <span className="text-[#3df57b]">LIVE MULTICALL3</span>
              </div>

              <ArchitectureSchematicSvg activeIdx={activePillarIdx} />

              <div className="mt-4 grid grid-cols-2 gap-2 font-mono text-[11px] sm:grid-cols-4">
                {[
                  { label: "InkGM", addr: INK_CONTRACTS.INK_GM },
                  { label: "TydroPool", addr: INK_CONTRACTS.TYDRO_POOL },
                  { label: "Merkl", addr: INK_CONTRACTS.MERKL_DISTRIBUTOR },
                  { label: "Oracle", addr: INK_CONTRACTS.TYDRO_PRICE_ORACLE },
                ].map((c) => (
                  <a
                    key={c.label}
                    href={explorerAddressUrl(c.addr)}
                    target="_blank"
                    rel="noreferrer"
                    className="recessed-cell flex items-center justify-between rounded-[3px] px-3 py-2 text-[#c8c4d8] transition hover:border-[#A486EE]/60 hover:text-white"
                  >
                    <span>{c.label}</span>
                    <ExternalLink className="h-3 w-3 text-[#CBB8F9]" />
                  </a>
                ))}
              </div>
            </InteractiveGlowCard>
          </div>
        </div>
      </section>

      {/* 04 · NON-CUSTODIAL TRUST MATRIX */}
      <section
        id="trust-matrix"
        className="w-full scroll-mt-24 border-b border-white/10 py-16 sm:py-24"
      >
        <div className="mx-auto w-full max-w-[1480px] px-4 sm:px-6 lg:px-10">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#ff5fa2]">
                04 · NON-CUSTODIAL TRUST MATRIX
              </p>
              <DecodeText
                as="h2"
                text="WHY SELF-CUSTODY *WINS ON INK.*"
                className="mt-2 font-display text-2xl font-extrabold uppercase leading-tight text-white sm:text-4xl"
              />
            </div>

            <div className="flex items-center gap-2 font-mono text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#3df57b]/40 bg-[#0f1b15] px-3 py-1.5 text-[#3df57b]">
                <ShieldCheck className="h-3.5 w-3.5" />
                CUSTODIAL: FALSE
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-white/12 bg-[#111019] px-3 py-1.5 text-white">
                PLATFORM FEE: 0%
              </span>
            </div>
          </div>

          {/* Prominent Security Callout Line */}
          <div className="mt-6 flex items-center gap-3 rounded-[4px] border border-[#7C5CD6]/50 bg-[#151224] px-5 py-4">
            <ShieldAlert className="h-5 w-5 shrink-0 text-[#CBB8F9]" />
            <p className="font-display text-sm font-bold text-white sm:text-base">
              Custodial bots = rug risk. Your keys never leave your wallet with
              INKMAXXING.
            </p>
          </div>

          <InteractiveGlowCard className="mt-6 rounded-[4px] p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-white/10 bg-[#0C0B12] font-mono text-xs uppercase tracking-wider">
                    <th className="w-[22%] px-6 py-4 text-[#9a96ad]">
                      Dimension
                    </th>
                    <th className="w-[39%] border-l border-white/8 bg-[#0f1b15]/80 px-6 py-4 text-[#3df57b]">
                      <span className="inline-flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4" />
                        INKMAXXING (Non-Custodial)
                      </span>
                    </th>
                    <th className="w-[39%] border-l border-white/8 bg-[#1d1113]/80 px-6 py-4 text-[#ff6b4a]">
                      <span className="inline-flex items-center gap-2">
                        <ShieldAlert className="h-4 w-4" />
                        Custodial farm bots
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8 text-sm">
                  {COMPARISON_ROWS.map((row) => (
                    <tr
                      key={row.dimension}
                      className="transition-colors hover:bg-[#151320]"
                    >
                      <td className="px-6 py-4 font-mono text-xs font-semibold text-white">
                        {row.dimension}
                      </td>
                      <td className="border-l border-white/8 bg-[#0f1b15]/35 px-6 py-4 text-[#e7fced]">
                        <div className="flex items-start gap-2.5">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#3df57b]" />
                          <span>{row.inkmaxxing}</span>
                        </div>
                      </td>
                      <td className="border-l border-white/8 px-6 py-4 text-[#b8b4c8]">
                        <div className="flex items-start gap-2.5">
                          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#ff6b4a]" />
                          <span>{row.competitor}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </InteractiveGlowCard>
        </div>
      </section>
    </>
  );
}
