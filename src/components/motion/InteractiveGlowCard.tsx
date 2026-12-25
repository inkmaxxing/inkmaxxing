"use client";

import type { PointerEvent, ReactNode } from "react";
import { useRef, useState } from "react";

interface InteractiveGlowCardProps {
  children: ReactNode;
  className?: string;
  halftone?: boolean;
}

export function InteractiveGlowCard({
  children,
  className = "",
  halftone = false,
}: InteractiveGlowCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [spot, setSpot] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });

  const handleMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    setSpot({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
      active: true,
    });
  };

  const handleLeave = () => {
    setSpot((prev) => ({ ...prev, active: false }));
  };

  return (
    <div
      ref={cardRef}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={`glass-panel relative overflow-hidden ${
        halftone ? "inkmax-halftone-plate" : ""
      } ${className}`}
    >
      {/* Precision cursor-tracked 1px edge highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] p-[1px] transition-opacity duration-200"
        style={{
          opacity: spot.active ? 1 : 0,
          background: `radial-gradient(240px circle at ${spot.x}% ${spot.y}%, rgba(203,184,249,0.65), rgba(164,134,238,0.22) 45%, transparent 72%)`,
          WebkitMask:
            "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
          WebkitMaskComposite: "xor",
          maskComposite: "exclude",
        }}
      />

      {/* Architectural 6px corner L-ticks on featured plates */}
      {halftone && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 z-20 h-1.5 w-1.5 border-l border-t border-[#C4B0F8]/70"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-0 z-20 h-1.5 w-1.5 border-r border-t border-[#C4B0F8]/70"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 z-20 h-1.5 w-1.5 border-b border-l border-[#C4B0F8]/70"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 right-0 z-20 h-1.5 w-1.5 border-b border-r border-[#C4B0F8]/70"
          />
        </>
      )}

      <div className="relative z-10">{children}</div>
    </div>
  );
}
