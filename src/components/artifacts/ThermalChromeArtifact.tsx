"use client";

import { useEffect, useRef, useState } from "react";

export type ArtifactVariant = "footprint" | "multipliers" | "sybil" | "readiness";

interface ThermalChromeArtifactProps {
  variant: ArtifactVariant;
  className?: string;
  energy?: number;
  onCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
}

const ARTIFACT_ALT: Record<ArtifactVariant, string> = {
  footprint: "INKMAXXING liquid chrome ink drop with ripple rings",
  multipliers: "INKMAXXING faceted chrome diamond prism with orbital gyro rings",
  sybil: "INKMAXXING hexagonal iridescent vault shield",
  readiness: "INKMAXXING stacked octagonal chrome monolith with orbital halo",
};

const HALO_PALETTE: Record<ArtifactVariant, string> = {
  footprint:
    "radial-gradient(circle, rgba(59,130,246,0.44) 0%, rgba(154,122,230,0.34) 40%, rgba(255,95,162,0.16) 66%, transparent 78%)",
  multipliers:
    "radial-gradient(circle, rgba(61,245,123,0.34) 0%, rgba(154,122,230,0.42) 42%, rgba(59,130,246,0.18) 66%, transparent 78%)",
  sybil:
    "radial-gradient(circle, rgba(255,107,74,0.34) 0%, rgba(124,92,214,0.4) 42%, rgba(255,95,162,0.22) 66%, transparent 78%)",
  readiness:
    "radial-gradient(circle, rgba(196,176,248,0.48) 0%, rgba(124,92,214,0.32) 38%, rgba(255,95,162,0.22) 64%, transparent 78%)",
};

const PARTICLE_DOTS = [
  { top: "14%", left: "16%", size: 5, color: "#3DF57B", delay: "0s" },
  { top: "20%", right: "14%", size: 6, color: "#FF5FA2", delay: "1.1s" },
  { bottom: "22%", left: "12%", size: 4, color: "#3B82F6", delay: "2.2s" },
  { bottom: "16%", right: "18%", size: 5, color: "#FF6B4A", delay: "0.6s" },
  { top: "48%", left: "6%", size: 3.5, color: "#C4B0F8", delay: "1.7s" },
  { top: "42%", right: "8%", size: 4, color: "#9A7AE6", delay: "2.8s" },
] as const;

export function ThermalChromeArtifact({
  variant,
  className = "h-72 w-72",
  energy = 0.5,
  onCanvasReady,
}: ThermalChromeArtifactProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const tiltRef = useRef<HTMLDivElement | null>(null);
  const sheenRef = useRef<HTMLDivElement | null>(null);
  const energyRef = useRef(energy);
  const [failedVariant, setFailedVariant] = useState<ArtifactVariant | null>(
    null
  );

  const useFallback = failedVariant === variant;
  const artifactSrc = useFallback ? "/logo.png" : `/artifacts/${variant}.png`;

  useEffect(() => {
    energyRef.current = energy;
  }, [energy]);

  useEffect(() => {
    onCanvasReady?.(null);
  }, [variant, onCanvasReady]);

  useEffect(() => {
    const stage = stageRef.current;
    const tiltEl = tiltRef.current;
    const sheenEl = sheenRef.current;
    if (!stage || !tiltEl) return;

    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let targetRx = 0;
    let targetRy = 0;
    let currentRx = 0;
    let currentRy = 0;
    let dragOffsetRx = 0;
    let dragOffsetRy = 0;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let spotX = 50;
    let spotY = 50;
    let spotOpacity = 0;

    const handlePointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      stage.setPointerCapture?.(e.pointerId);
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = stage.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));

      spotX = ((nx + 1) * 0.5) * 100;
      spotY = ((ny + 1) * 0.5) * 100;
      spotOpacity = 0.85;

      if (dragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        dragOffsetRy = Math.max(-28, Math.min(28, dragOffsetRy + dx * 0.28));
        dragOffsetRx = Math.max(-24, Math.min(24, dragOffsetRx - dy * 0.24));
        targetRy = dragOffsetRy;
        targetRx = dragOffsetRx;
      } else {
        targetRy = nx * 16;
        targetRx = -ny * 14;
      }
    };

    const handlePointerUp = () => {
      dragging = false;
      dragOffsetRx = 0;
      dragOffsetRy = 0;
      targetRx = 0;
      targetRy = 0;
    };

    const handlePointerLeave = () => {
      dragging = false;
      dragOffsetRx = 0;
      dragOffsetRy = 0;
      targetRx = 0;
      targetRy = 0;
      spotOpacity = 0;
    };

    stage.addEventListener("pointerdown", handlePointerDown);
    stage.addEventListener("pointermove", handlePointerMove);
    stage.addEventListener("pointerup", handlePointerUp);
    stage.addEventListener("pointerleave", handlePointerLeave);

    let rafId = 0;
    const t0 = performance.now();

    const animate = (now: number) => {
      const elapsed = (now - t0) * 0.001;
      const eVal = energyRef.current;

      currentRx += (targetRx - currentRx) * 0.1;
      currentRy += (targetRy - currentRy) * 0.1;

      const floatY = reduceMotion ? 0 : Math.sin(elapsed * (1.25 + eVal * 0.55)) * 7;
      const idleRy = reduceMotion ? 0 : Math.sin(elapsed * 0.72) * 4.5;
      const idleRx = reduceMotion ? 0 : Math.cos(elapsed * 0.58) * 3.0;
      const scale = 1 + (dragging ? 0.035 : 0);

      tiltEl.style.transform = `perspective(1100px) translate3d(0, ${floatY.toFixed(2)}px, 0) rotateX(${(currentRx + idleRx).toFixed(2)}deg) rotateY(${(currentRy + idleRy).toFixed(2)}deg) scale(${scale})`;

      if (sheenEl) {
        sheenEl.style.opacity = spotOpacity.toFixed(2);
        sheenEl.style.background = `radial-gradient(220px circle at ${spotX.toFixed(1)}% ${spotY.toFixed(1)}%, rgba(255,95,162,0.26), rgba(61,245,123,0.18) 38%, rgba(59,130,246,0.16) 62%, transparent 78%)`;
      }

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      stage.removeEventListener("pointerdown", handlePointerDown);
      stage.removeEventListener("pointermove", handlePointerMove);
      stage.removeEventListener("pointerup", handlePointerUp);
      stage.removeEventListener("pointerleave", handlePointerLeave);
    };
  }, [variant]);

  return (
    <div
      ref={stageRef}
      data-artifact-src={artifactSrc}
      className={`relative flex cursor-grab items-center justify-center select-none active:cursor-grabbing ${className}`}
      aria-label={ARTIFACT_ALT[variant]}
    >
      {/* Luminous violet/cobalt/magenta radial halo behind the studio PNG */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-2 rounded-full blur-2xl transition-all duration-500"
        style={{
          background: HALO_PALETTE[variant],
          opacity: 0.78 + Math.min(0.22, energy * 0.22),
        }}
      />

      {/* Subtle floating chromatic particle aura */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {PARTICLE_DOTS.map((dot, idx) => (
          <span
            key={idx}
            className="absolute animate-pulse rounded-full"
            style={{
              ...("top" in dot ? { top: dot.top } : {}),
              ...("bottom" in dot ? { bottom: dot.bottom } : {}),
              ...("left" in dot ? { left: dot.left } : {}),
              ...("right" in dot ? { right: dot.right } : {}),
              width: `${dot.size}px`,
              height: `${dot.size}px`,
              backgroundColor: dot.color,
              boxShadow: `0 0 12px ${dot.color}`,
              animationDelay: dot.delay,
              opacity: 0.65,
            }}
          />
        ))}
      </div>

      {/* 3D pointer-tilting studio PNG stage */}
      <div
        ref={tiltRef}
        className="relative flex h-full w-full items-center justify-center will-change-transform"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={artifactSrc}
          alt={ARTIFACT_ALT[variant]}
          draggable={false}
          loading="eager"
          decoding="async"
          onError={() => {
            if (!useFallback) {
              setFailedVariant(variant);
            }
          }}
          className={
            useFallback
              ? "h-[74%] w-[74%] rounded-[32px] border border-[#C4B0F8]/35 object-cover shadow-[0_0_52px_rgba(154,122,230,0.45),0_20px_48px_rgba(124,92,214,0.38)]"
              : "h-[92%] w-[92%] object-contain drop-shadow-[0_24px_48px_rgba(85,66,196,0.45)]"
          }
        />

        {/* Dynamic chromatic spotlight sheen */}
        <div
          ref={sheenRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full mix-blend-screen transition-opacity duration-300"
          style={{ opacity: 0 }}
        />
      </div>
    </div>
  );
}
