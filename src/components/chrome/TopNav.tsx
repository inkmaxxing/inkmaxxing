"use client";

import { Check, Copy } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { OdometerNumber } from "@/components/motion/OdometerNumber";
import { INK_CHAIN_ID, INKMAXXING_SOCIALS } from "@/lib/ink/constants";
import { WalletPill } from "./WalletPill";

interface LiveChainBadge {
  chainId: number;
  blockNumber: number | null;
  rpcHealthy: boolean;
}

const NAV_ITEMS = [
  { href: "/", label: "Deck" },
  { href: "/routine", label: "Routine" },
  { href: "/progress", label: "Progress" },
  { href: "/watchlist", label: "Watchlist" },
] as const;

function shortCa(ca: string): string {
  if (ca.length <= 12) return ca;
  return `${ca.slice(0, 6)}…${ca.slice(-4)}`;
}

function GitHubIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-[15px] w-[15px] fill-current"
      aria-hidden="true"
    >
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-[14px] w-[14px] fill-current"
      aria-hidden="true"
    >
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export function TopNav() {
  const pathname = usePathname();
  const [status, setStatus] = useState<LiveChainBadge | null>(null);
  const [copiedCa, setCopiedCa] = useState(false);

  const hasTokenCa = INKMAXXING_SOCIALS.tokenCa.length > 0;
  const hasXUrl = INKMAXXING_SOCIALS.xUrl.length > 0;

  useEffect(() => {
    let active = true;
    const sync = () => {
      fetch("/api/chain-status", { cache: "no-store" })
        .then((res) => res.json())
        .then((data: LiveChainBadge) => {
          if (active) setStatus(data);
        })
        .catch(() => undefined);
    };
    sync();
    const timer = setInterval(sync, 20_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const handleCopyCa = async () => {
    if (!hasTokenCa) return;
    try {
      await navigator.clipboard.writeText(INKMAXXING_SOCIALS.tokenCa);
      setCopiedCa(true);
      window.setTimeout(() => setCopiedCa(false), 1800);
    } catch {
      // ignore clipboard denial
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/10 bg-[#0B0A10]/95">
      {/* Top Status Strip */}
      <div className="border-b border-white/8 bg-[#0C0B12]">
        <div className="mx-auto flex w-full max-w-[1480px] items-center justify-between gap-3 px-4 py-1.5 font-mono text-[10.5px] tracking-[0.14em] text-[#CBB8F9] sm:px-6 lg:px-10">
          <span className="truncate">
            INK MAINNET 57073 · NON-CUSTODIAL · 0% FEE
          </span>

          <div className="flex shrink-0 items-center gap-3">
            {/* Compact CA badge for mobile / narrow laptops (< xl) */}
            {hasTokenCa ? (
              <button
                type="button"
                onClick={() => void handleCopyCa()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[2px] border border-[#C4B0F8]/25 bg-[#111019] px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#C4B0F8] transition-colors hover:border-[#A486EE]/60 hover:text-white xl:hidden"
                title="Copy token contract address"
              >
                <span>
                  {copiedCa
                    ? "COPIED CA"
                    : `CA: ${shortCa(INKMAXXING_SOCIALS.tokenCa)}`}
                </span>
                {copiedCa ? (
                  <Check className="h-2.5 w-2.5 text-[#3df57b]" />
                ) : (
                  <Copy className="h-2.5 w-2.5" />
                )}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#C4B0F8]/20 bg-[#111019] px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#C4B0F8]/80 xl:hidden">
                <span className="h-[5px] w-[5px] shrink-0 rounded-[1px] bg-[#C4B0F8]" />
                <span>$MAXX COMING SOON</span>
              </span>
            )}

            <div className="hidden items-center gap-2 text-[#9a96ad] sm:inline-flex">
              <span
                className={`h-1.5 w-1.5 rounded-[1px] ${
                  status?.rpcHealthy ? "bg-[#3df57b]" : "bg-[#9a96ad]"
                }`}
              />
              <span>CHAIN {status?.chainId ?? INK_CHAIN_ID}</span>
              <span className="text-white/20">·</span>
              <span className="text-white">
                {status?.blockNumber ? (
                  <OdometerNumber
                    value={`#${status.blockNumber.toLocaleString("en-US")}`}
                  />
                ) : (
                  "syncing…"
                )}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Nav Bar */}
      <div className="mx-auto flex w-full max-w-[1480px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-10">
        <div className="flex shrink-0 items-center gap-3">
          <Link href="/" className="group flex items-center gap-2.5">
            <span className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[#7C5CD6]/50 bg-[#111019]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.png"
                alt="INKMAXXING logo"
                className="h-full w-full object-cover"
              />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-white transition group-hover:text-[#CBB8F9] sm:text-xl">
              INKMAXXING
            </span>
          </Link>

          <div className="hidden items-center gap-2 rounded-[3px] border border-white/10 bg-[#111019] px-3 py-1 font-mono text-[11px] text-[#9a96ad] 2xl:inline-flex">
            <span
              className={`h-1.5 w-1.5 rounded-[1px] ${
                status?.rpcHealthy ? "bg-[#3df57b]" : "bg-[#9a96ad]"
              }`}
            />
            <span>INK {status?.chainId ?? INK_CHAIN_ID}</span>
            <span className="text-white/20">·</span>
            <span className="text-white">
              {status?.blockNumber ? (
                <OdometerNumber
                  value={`#${status.blockNumber.toLocaleString("en-US")}`}
                />
              ) : (
                "syncing…"
              )}
            </span>
          </div>
        </div>

        <nav
          aria-label="Primary navigation"
          className="flex shrink-0 items-center gap-1 rounded-[3px] border border-white/12 bg-[#0C0B12] p-0.5"
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-[2px] px-3.5 py-1.5 font-mono text-xs uppercase tracking-wider transition sm:px-4 ${
                  isActive
                    ? "bg-[#FFFFFF] font-semibold text-[#0B0A10]"
                    : "text-[#c4c0d4] hover:bg-[#151320] hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right-Hand Cluster: CA Badge -> GitHub -> X -> WalletPill */}
        <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
          {/* 1. CA Coming Soon / Copyable CA Badge */}
          {hasTokenCa ? (
            <button
              type="button"
              onClick={() => void handleCopyCa()}
              title="Copy token contract address"
              aria-label="Copy token contract address"
              className="hidden h-9 shrink-0 cursor-pointer items-center gap-2 rounded-[3px] border border-[#C4B0F8]/25 bg-[#111019] px-3 font-mono text-[10px] uppercase tracking-[0.08em] text-[#C4B0F8] transition-colors hover:border-[#A486EE]/60 hover:text-white xl:inline-flex"
            >
              <span className="h-[5px] w-[5px] shrink-0 rounded-[1px] bg-[#C4B0F8]" />
              <span>
                {copiedCa
                  ? "COPIED"
                  : `CA: ${shortCa(INKMAXXING_SOCIALS.tokenCa)}`}
              </span>
              {copiedCa ? (
                <Check className="h-3 w-3 text-[#3df57b]" />
              ) : (
                <Copy className="h-3 w-3 text-white/60" />
              )}
            </button>
          ) : (
            <span
              className="hidden h-9 shrink-0 items-center gap-2 rounded-[3px] border border-[#C4B0F8]/20 bg-[#111019] px-3 font-mono text-[10px] uppercase tracking-[0.08em] text-[#C4B0F8]/80 xl:inline-flex"
              aria-label="$MAXX coming soon"
            >
              <span className="h-[5px] w-[5px] shrink-0 rounded-[1px] bg-[#C4B0F8]" />
              <span>$MAXX COMING SOON</span>
            </span>
          )}

          {/* 2. GitHub Icon Button */}
          <a
            href={INKMAXXING_SOCIALS.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="INKMAXXING GitHub"
            title="GitHub"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[3px] border border-white/12 bg-[#111019] text-white/75 transition-colors hover:border-[#A486EE]/55 hover:text-white"
          >
            <GitHubIcon />
          </a>

          {/* 3. X Icon Placeholder / Live Link Button */}
          {hasXUrl ? (
            <a
              href={INKMAXXING_SOCIALS.xUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="INKMAXXING on X"
              title="X"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[3px] border border-white/12 bg-[#111019] text-white/75 transition-colors hover:border-[#A486EE]/55 hover:text-white"
            >
              <XIcon />
            </a>
          ) : (
            <button
              type="button"
              aria-label="X coming soon"
              title="X — coming soon"
              className="inline-flex h-9 w-9 shrink-0 cursor-default items-center justify-center rounded-[3px] border border-white/12 bg-[#111019] text-white/75 opacity-80 transition-colors hover:border-[#C4B0F8]/40 hover:text-white"
            >
              <XIcon />
            </button>
          )}

          {/* 4. WalletPill (far right) */}
          <WalletPill />
        </div>
      </div>
    </header>
  );
}
