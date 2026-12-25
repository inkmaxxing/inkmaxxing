import type { Metadata } from "next";
import { ChromaticStage } from "@/components/chrome/ChromaticStage";
import { TopNav } from "@/components/chrome/TopNav";
import { ProgressExperience } from "@/components/progress/ProgressExperience";

export const metadata: Metadata = {
  title: "INKMAXXING — Progress & Maxxing Tier (Ink Mainnet 57073)",
  description:
    "INKMAXXING Progress: connect your wallet on Ink Mainnet (57073) to view your live Maxxing Tier (Tier 0 to Tier 4), next unlock checklist, and verified on-chain activity report.",
  openGraph: {
    url: "/progress",
    type: "website",
    title: "INKMAXXING — Progress & Maxxing Tier",
    description:
      "Connect your wallet on Ink Mainnet (57073) to track your INKMAXXING Maxxing Tier and next routine unlocks.",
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
    title: "INKMAXXING — Progress & Maxxing Tier",
    description:
      "Connect your wallet on Ink Mainnet (57073) to track your INKMAXXING Maxxing Tier.",
    images: ["/og-card.png"],
  },
};

export default function ProgressPage() {
  return (
    <ChromaticStage mood="violet">
      <TopNav />
      <main className="mx-auto w-full max-w-[1480px] px-4 pb-24 pt-10 sm:px-6 lg:px-10">
        <ProgressExperience />
      </main>
    </ChromaticStage>
  );
}
