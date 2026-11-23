"use client";

import { useEffect } from "react";
import { motion, useReducedMotion, useSpring, useTransform } from "motion/react";

interface SpringFigureProps {
  value: number;
  formatter: (value: number) => string;
  className?: string;
  precision?: number;
}

export function SpringFigure({
  value,
  formatter,
  className,
  precision = 0,
}: SpringFigureProps) {
  const reduceMotion = useReducedMotion();
  const spring = useSpring(value, { stiffness: 400, damping: 30 });

  useEffect(() => {
    if (reduceMotion) {
      spring.jump(value);
    } else {
      spring.set(value);
    }
  }, [value, spring, reduceMotion]);

  const factor = Math.pow(10, precision);
  const display = useTransform(spring, (latest) =>
    formatter(Math.round(latest * factor) / factor)
  );

  return (
    <motion.span
      aria-live="polite"
      className={`tabular-figures ${className ?? ""}`}
      initial={false}
      transition={reduceMotion ? { duration: 0 } : undefined}
    >
      {display}
    </motion.span>
  );
}
