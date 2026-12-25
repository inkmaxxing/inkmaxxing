import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans, Rubik } from "next/font/google";
import { Web3Provider } from "@/components/providers/Web3Provider";
import "./globals.css";

const rubik = Rubik({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

const resolvedSiteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://inkmaxxing.fun";

export const metadata: Metadata = {
  metadataBase: new URL(resolvedSiteUrl),
  title: "INKMAXXING — Ink Airdrop Maximizing Deck (Ink Mainnet 57073)",
  description:
    "INKMAXXING is a non-custodial airdrop maximizer for the Ink ecosystem. Connect your wallet, run verified daily routines, and track your Maxxing Tier on Ink Mainnet (57073).",
  openGraph: {
    url: "https://inkmaxxing.fun",
    type: "website",
    title: "INKMAXXING — Ink Airdrop Maximizing Deck (Ink Mainnet 57073)",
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
    title: "INKMAXXING — Ink Airdrop Maximizing Deck (Ink Mainnet 57073)",
    description:
      "INKMAXXING is a non-custodial airdrop maximizer for the Ink ecosystem. Keys never leave your wallet. 0% platform fee.",
    images: ["/og-card.png"],
  },
  icons: {
    icon: "/logo.png",
    apple: "/logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${rubik.variable} ${plusJakartaSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-[#0B0A10] text-[#f5f5f7] antialiased">
        <Web3Provider>{children}</Web3Provider>
      </body>
    </html>
  );
}
