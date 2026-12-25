import type { Metadata } from "next";
import Link from "next/link";
import { ChromaticStage } from "@/components/chrome/ChromaticStage";
import { TopNav } from "@/components/chrome/TopNav";
import { DecodeText } from "@/components/motion/DecodeText";
import {
  RoutineConsole,
  type RoutineFocus,
} from "@/components/routine/RoutineConsole";
import { INKMAXXING_DISCLAIMER } from "@/lib/ink/constants";

export const metadata: Metadata = {
  title: "INKMAXXING — Non-Custodial 1-Click Daily Routine Console",
  description:
    "INKMAXXING Daily Routine: sign verified Ink 57073 InkGM, Tydro supply, Merkl claims, and WETH wrap actions directly from your wallet with 0% platform fee.",
  openGraph: {
    url: "/routine",
    type: "website",
    title: "INKMAXXING — 1-Click Daily Routine Console",
    description:
      "Sign verified Ink 57073 daily InkGM, Tydro supply, Merkl claims, and WETH wrap actions directly from your wallet with 0% INKMAXXING fee.",
    siteName: "INKMAXXING",
    images: [
      {
        url: "/og-card.png",
        width: 1536,
        height: 864,
        alt: "INKMAXXING — Non-custodial airdrop maximizer for the Ink ecosystem",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    site: "@ink_maxxing",
    title: "INKMAXXING — 1-Click Daily Routine Console",
    description:
      "Non-custodial 1-click Ink Mainnet (57073) daily routine with 0% INKMAXXING platform fee.",
    images: ["/og-card.png"],
  },
};

interface RoutinePageProps {
  searchParams: Promise<{ focus?: string }>;
}

const VALID_FOCUSES = new Set<RoutineFocus>(["gm", "supply", "claim", "swap"]);

export default async function RoutinePage({ searchParams }: RoutinePageProps) {
  const params = await searchParams;
  const rawFocus = params?.focus?.trim().toLowerCase() as
    | RoutineFocus
    | undefined;
  const initialFocus =
    rawFocus && VALID_FOCUSES.has(rawFocus) ? rawFocus : undefined;

  return (
    <ChromaticStage mood="obsidian">
      <TopNav />
      <main className="mx-auto w-full max-w-[1480px] px-4 pb-24 pt-10 sm:px-6 lg:px-10">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#CBB8F9]">
              INK MAINNET (57073) · CLIENT-SIGNED EXECUTION
            </p>
            <DecodeText
              as="h1"
              onMount
              text="1-CLICK DAILY *ROUTINE CONSOLE.*"
              className="mt-2 font-display text-3xl font-extrabold text-white sm:text-4xl"
            />
            <p className="mt-2 max-w-2xl text-sm text-[#c8c4d8]">
              Execute verified InkGM check-ins, Tydro collateral supplies and
              withdrawals with live projected Health Factor, Merkl ERC-20
              claims, and WETH wraps with 0% INKMAXXING platform fee.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/progress"
              className="pill-cta-white inline-flex items-center gap-2 px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider"
            >
              View My Progress →
            </Link>
            <Link
              href="/"
              className="glass-circle inline-flex items-center gap-2 px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-white"
            >
              ← Back to Deck
            </Link>
          </div>
        </div>

        <RoutineConsole initialFocus={initialFocus} />

        <footer className="mt-12 border-t border-white/10 pt-5 font-mono text-[11px] text-[#9a96ad]">
          {INKMAXXING_DISCLAIMER}
        </footer>
      </main>
    </ChromaticStage>
  );
}
