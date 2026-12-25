"use client";

import { useEffect, useState } from "react";

const SECTIONS = [
  { id: "deck-hero", label: "01 DECK" },
  { id: "merkl-live", label: "02 MERKL LIVE" },
  { id: "tier-anatomy", label: "03 TIER ANATOMY" },
  { id: "trust-matrix", label: "04 TRUST MATRIX" },
  { id: "routine-console", label: "05 ROUTINE" },
] as const;

interface SideTelemetryRailProps {
  blockNumber?: number | null;
}

export function SideTelemetryRail({ blockNumber }: SideTelemetryRailProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const scrollY = window.scrollY;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      setProgress(Math.max(0, Math.min(1, scrollY / maxScroll)));

      let current = 0;
      for (let i = 0; i < SECTIONS.length; i++) {
        const el = document.getElementById(SECTIONS[i].id);
        if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.44) {
          current = i;
        }
      }
      setActiveIdx(current);
    };

    const schedule = () => {
      if (!rafId) rafId = requestAnimationFrame(update);
    };

    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <aside
      aria-label="Section telemetry navigation"
      className="fixed right-3 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-center gap-3 rounded-[3px] border border-[#C4B0F8]/18 bg-[#111019] px-2.5 py-4 2xl:flex"
    >
      <span
        title={
          blockNumber
            ? `Ink 57073 Block #${blockNumber.toLocaleString()}`
            : "Ink 57073 Live"
        }
        className="h-1.5 w-1.5 rounded-[1px] bg-[#3df57b]"
      />

      <div className="relative h-36 w-[2px] bg-white/12">
        <div
          className="absolute left-0 top-0 w-[2px] bg-gradient-to-b from-[#3b82f6] via-[#3df57b] to-[#A486EE] transition-[height] duration-150"
          style={{ height: `${progress * 100}%` }}
        />
        <div className="absolute inset-0 flex flex-col items-center justify-between">
          {SECTIONS.map((sec, idx) => {
            const isActive = idx === activeIdx;
            const isPast = idx < activeIdx;
            return (
              <a
                key={sec.id}
                href={`#${sec.id}`}
                title={sec.label}
                aria-label={`Scroll to ${sec.label}`}
                className={`block h-2 w-2 rounded-[1px] border transition-all ${
                  isActive
                    ? "scale-125 border-white bg-[#3df57b]"
                    : isPast
                      ? "border-[#A486EE] bg-[#A486EE]"
                      : "border-white/30 bg-[#0C0B12] hover:border-white"
                }`}
              />
            );
          })}
        </div>
      </div>

      <span className="select-none font-mono text-[9px] font-semibold tracking-[0.16em] text-[#d6d6e6] [writing-mode:vertical-rl] rotate-180">
        {SECTIONS[activeIdx].label}
      </span>
    </aside>
  );
}
