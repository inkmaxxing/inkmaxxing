import type { ReactNode } from "react";

export type ChromaticMood = "obsidian" | "violet" | "prism";

interface ChromaticStageProps {
  mood?: ChromaticMood;
  children: ReactNode;
  className?: string;
}

export function ChromaticStage({
  mood = "obsidian",
  children,
  className = "",
}: ChromaticStageProps) {
  const moodBackground =
    mood === "violet"
      ? "bg-[radial-gradient(ellipse_70%_44%_at_50%_18%,rgba(164,134,238,0.12)_0%,rgba(124,92,214,0.06)_42%,rgba(11,10,16,0)_76%)]"
      : mood === "prism"
        ? "bg-[radial-gradient(ellipse_68%_42%_at_56%_16%,rgba(203,184,249,0.11)_0%,rgba(124,92,214,0.06)_42%,rgba(11,10,16,0)_76%)]"
        : "bg-[radial-gradient(ellipse_64%_40%_at_52%_14%,rgba(164,134,238,0.08)_0%,rgba(124,92,214,0.04)_40%,rgba(11,10,16,0)_74%)]";

  return (
    <div
      className={`relative min-h-screen overflow-x-hidden bg-[#0B0A10] text-[#f5f5f7] ${className}`}
    >
      {/* Subtle Architectural Micro-Grid */}
      <div
        aria-hidden="true"
        className="obsidian-micro-grid pointer-events-none fixed inset-0 z-0"
      />

      {/* Restrained Top Atmospheric Violet Sheen */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-0 transition-all duration-700 ${moodBackground}`}
      />

      {/* Restrained Edge Sheen (Top) */}
      <div
        aria-hidden="true"
        className={`prism-leak-top pointer-events-none fixed -top-28 left-[-10%] right-[-10%] z-0 h-44 ${
          mood === "prism" ? "opacity-55" : "opacity-35"
        }`}
      />

      {/* Restrained Edge Sheen (Bottom) */}
      <div
        aria-hidden="true"
        className={`prism-leak-bottom pointer-events-none fixed -bottom-28 left-[-10%] right-[-10%] z-0 h-48 ${
          mood === "prism" ? "opacity-45" : "opacity-30"
        }`}
      />

      {/* Tactile Analog Film Grain Overlay */}
      <div
        aria-hidden="true"
        className="film-grain-overlay pointer-events-none fixed inset-0 z-[1]"
      />

      {/* Main Content */}
      <div className="relative z-10">{children}</div>
    </div>
  );
}
