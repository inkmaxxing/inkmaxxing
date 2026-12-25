"use client";

import { Fragment, useEffect, useMemo, useRef } from "react";

const MATRIX_GLYPHS = "01#/%@+XZ";

function WordChars({ text }: { text: string }) {
  const parts = text.split(/( )/);
  return (
    <>
      {parts.map((part, i) =>
        part === " " ? (
          " "
        ) : part ? (
          <span key={i} className="im-w">
            {Array.from(part).map((ch, ci) => (
              <span key={ci} className="im-c">
                {ch}
              </span>
            ))}
          </span>
        ) : null
      )}
    </>
  );
}

interface DecodeTextProps {
  text: string;
  as?: "h1" | "h2" | "h3" | "span" | "p" | "div";
  className?: string;
  onMount?: boolean;
  delay?: number;
  speed?: number;
  triggerKey?: string | number;
  id?: string;
}

export function DecodeText({
  text,
  as: Tag = "h2",
  className = "",
  onMount = false,
  delay = 0,
  speed = 15,
  triggerKey,
  id,
}: DecodeTextProps) {
  const ref = useRef<HTMLElement | null>(null);

  const lines = useMemo(
    () =>
      text.split("\n").map((line) =>
        line
          .split(/(\*[^*]+\*)/)
          .filter(Boolean)
          .map((part) =>
            part.startsWith("*") && part.endsWith("*")
              ? { text: part.slice(1, -1), hl: true }
              : { text: part, hl: false }
          )
      ),
    [text]
  );

  const plainLabel = useMemo(
    () => text.replace(/\*/g, "").replace(/\n/g, " "),
    [text]
  );

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const chars = Array.from(el.querySelectorAll<HTMLElement>(".im-c"));
    if (
      chars.length === 0 ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      el.dataset.decode = "done";
      return;
    }

    let rafId = 0;
    let timerId = 0;

    const startDecode = () => {
      const t0 = performance.now();
      el.dataset.decode = "run";
      const tick = (now: number) => {
        const cursor = (now - t0) / speed;
        for (let i = 0; i < chars.length; i++) {
          const ch = chars[i];
          if (i < cursor - 5) {
            if (ch.dataset.g !== undefined) delete ch.dataset.g;
          } else if (i < cursor) {
            if (Math.random() < 0.65 || !ch.dataset.g || ch.dataset.g === " ") {
              ch.dataset.g =
                MATRIX_GLYPHS[(Math.random() * MATRIX_GLYPHS.length) | 0];
            }
          } else {
            ch.dataset.g = " ";
          }
        }

        if (cursor < chars.length + 5) {
          rafId = requestAnimationFrame(tick);
        } else {
          for (const ch of chars) delete ch.dataset.g;
          el.dataset.decode = "done";
        }
      };
      rafId = requestAnimationFrame(tick);
    };

    const schedule = () => {
      timerId = window.setTimeout(startDecode, delay);
    };

    let io: IntersectionObserver | null = null;
    if (onMount || triggerKey !== undefined) {
      schedule();
    } else {
      io = new IntersectionObserver(
        ([entry]) => {
          if (entry?.isIntersecting) {
            io?.disconnect();
            schedule();
          }
        },
        { threshold: 0.25 }
      );
      io.observe(el);
    }

    return () => {
      io?.disconnect();
      window.clearTimeout(timerId);
      cancelAnimationFrame(rafId);
      for (const ch of chars) delete ch.dataset.g;
      el.dataset.decode = "done";
    };
  }, [text, onMount, delay, speed, triggerKey]);

  return (
    <Tag
      ref={ref as never}
      id={id}
      className={`inkmax-decode ${className}`}
      data-decode="done"
      aria-label={plainLabel}
    >
      {lines.map((segs, li) => (
        <Fragment key={li}>
          {li > 0 && <br />}
          {segs.map((seg, si) =>
            seg.hl ? (
              <span key={si} className="im-hl">
                <WordChars text={seg.text} />
              </span>
            ) : (
              <WordChars key={si} text={seg.text} />
            )
          )}
        </Fragment>
      ))}
    </Tag>
  );
}
