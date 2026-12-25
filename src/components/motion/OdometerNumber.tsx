"use client";

import type { CSSProperties } from "react";

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

interface OdometerNumberProps {
  value: string | number;
  className?: string;
}

export function OdometerNumber({
  value,
  className = "",
}: OdometerNumberProps) {
  const formatted = typeof value === "number" ? value.toLocaleString("en-US") : value;
  let digitIdx = 0;

  return (
    <span className={`inkmax-odo ${className}`}>
      <span className="inkmax-odo-sr">{formatted}</span>
      {Array.from(formatted).map((ch, idx) => {
        const isDigit = ch >= "0" && ch <= "9";
        if (!isDigit) {
          return (
            <span key={`sep-${idx}-${ch}`} aria-hidden="true">
              {ch}
            </span>
          );
        }

        const k = digitIdx++;
        const style = {
          "--d": Number(ch),
          "--k": k,
        } as CSSProperties;

        return (
          <span key={`d-${idx}`} className="inkmax-odo-digit" aria-hidden="true">
            <span className="inkmax-odo-col" style={style}>
              {DIGITS.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}
