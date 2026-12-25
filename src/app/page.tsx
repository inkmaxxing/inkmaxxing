import type { Metadata } from "next";
import { ReadinessDeckExperience } from "@/components/deck/ReadinessDeckExperience";

export const metadata: Metadata = {
  title: "INKMAXXING — Ink Airdrop Maximizing Deck (Ink Mainnet 57073)",
  description:
    "INKMAXXING is a non-custodial airdrop maximizer for the Ink ecosystem. Connect your wallet, run verified daily routines, and track your Maxxing Tier on Progress.",
  openGraph: {
    url: "https://inkmaxxing.fun",
    type: "website",
    title: "INKMAXXING — Ink Airdrop Maximizing Deck",
    description:
      "INKMAXXING is a non-custodial airdrop maximizer for the Ink ecosystem. Connect your wallet, run verified daily routines, and track your Maxxing Tier on Progress.",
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
    title: "INKMAXXING — Ink Airdrop Maximizing Deck",
    description:
      "INKMAXXING is a non-custodial airdrop maximizer for the Ink ecosystem. Keys never leave your wallet. 0% platform fee.",
    images: ["/og-card.png"],
  },
};

export default function HomePage() {
  return <ReadinessDeckExperience />;
}
