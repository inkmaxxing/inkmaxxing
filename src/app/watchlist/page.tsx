import type { Metadata } from "next";
import { ChromaticStage } from "@/components/chrome/ChromaticStage";
import { TopNav } from "@/components/chrome/TopNav";
import { WatchlistExperience } from "@/components/watchlist/WatchlistExperience";

export const metadata: Metadata = {
  title: "INKMAXXING — Watchlist, TGE Simulator & Read-Only Alerts",
  description:
    "INKMAXXING Watchlist: track multiple Ink Mainnet (57073) wallets and Maxxing Tiers, model transparent pro-rata TGE scenarios, and connect read-only Telegram alerts.",
  openGraph: {
    url: "/watchlist",
    type: "website",
    title: "INKMAXXING — Watchlist & TGE Simulator",
    description:
      "Track multiple Ink Mainnet (57073) wallets and Maxxing Tiers with read-only Telegram alerts.",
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
    title: "INKMAXXING — Watchlist & TGE Simulator",
    description:
      "Track Ink Mainnet (57073) Maxxing Tiers and model pro-rata TGE scenarios with INKMAXXING.",
    images: ["/og-card.png"],
  },
};

export default function WatchlistPage() {
  return (
    <ChromaticStage mood="violet">
      <TopNav />
      <main className="mx-auto w-full max-w-[1480px] px-4 pb-24 pt-10 sm:px-6 lg:px-10">
        <WatchlistExperience />
      </main>
    </ChromaticStage>
  );
}
