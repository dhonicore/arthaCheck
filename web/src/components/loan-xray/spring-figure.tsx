"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { easeMotion, MOTION_DURATION_MS } from "@/lib/motion";

interface AnimatedFigureProps {
  value: number;
  formatter: (value: number) => string;
  className?: string;
  precision?: number;
  variant?: "mono" | "serif" | "sans";
  instant?: boolean;
  /**
   * Accessible name for the figure. Defaults to the formatted value; pass the
   * final value explicitly when an animation passes through intermediate
   * numbers that must never be announced as results.
   */
  ariaLabel?: string;
}

/**
 * Number tween via requestAnimationFrame from the previous value.
 * The first paint is never animated; reduced motion is instant.
 */
export function AnimatedFigure({
  value,
  formatter,
  className,
  precision = 0,
  variant = "mono",
  instant = false,
  ariaLabel,
}: AnimatedFigureProps) {
  const reduceMotion = useReducedMotion();
  const [display, setDisplay] = useState(value);
  const previousRef = useRef(value);
  const currentRef = useRef(value);
  const mountedRef = useRef(false);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      previousRef.current = value;
      currentRef.current = value;
      return;
    }

    if (reduceMotion || instant) {
      previousRef.current = value;
      currentRef.current = value;
      const frame = requestAnimationFrame(() => setDisplay(value));
      return () => cancelAnimationFrame(frame);
    }

    const from = previousRef.current;
    const to = value;
    if (from === to) return;

    let frame = 0;
    const startedAt = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / MOTION_DURATION_MS);
      const next = from + (to - from) * easeMotion(progress);
      currentRef.current = next;
      setDisplay(next);
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        previousRef.current = to;
        currentRef.current = to;
      }
    };

    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      previousRef.current = currentRef.current;
    };
  }, [value, reduceMotion, instant]);

  const factor = Math.pow(10, precision);
  const rendered = formatter(Math.round(display * factor) / factor);
  const family =
    variant === "serif"
      ? "font-serif tabular-nums"
      : variant === "sans"
        ? "font-sans tabular-nums"
        : "tabular-figures";

  return (
    <span
      className={`${family} ${className ?? ""}`}
      aria-label={ariaLabel ?? formatter(value)}
    >
      {rendered}
    </span>
  );
}

export const SpringFigure = AnimatedFigure;
