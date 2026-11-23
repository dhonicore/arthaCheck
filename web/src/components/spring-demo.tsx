"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion, useSpring, useTransform } from "motion/react";
import { Button } from "@/components/ui/button";

const rupeeFormatter = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** M1 tactile harness: spring config exactly stiffness 400 / damping 30. */
export function SpringDemo() {
  const reduceMotion = useReducedMotion();
  const [amount, setAmount] = useState(100000);
  const [shifted, setShifted] = useState(false);

  const spring = useSpring(amount, { stiffness: 400, damping: 30 });
  useEffect(() => {
    spring.set(amount);
  }, [amount, spring]);

  const figures = useTransform(spring, (value) => rupeeFormatter.format(Math.round(value)));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <motion.span aria-live="polite" className="tabular-figures text-2xl font-semibold">
          ₹<motion.span>{figures}</motion.span>
        </motion.span>
        <Button
          variant="ghost"
          className="touch-target"
          onClick={() => setAmount((current) => (current === 100000 ? 94800 : 100000))}
        >
          Spring the figure
        </Button>
      </div>
      <div className="h-6 rounded-input bg-sandbox p-1">
        <motion.div
          className="h-4 w-10 rounded-pill bg-action"
          animate={{ x: shifted ? 180 : 0 }}
          transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 400, damping: 30 }}
        />
      </div>
      <Button className="touch-target" onClick={() => setShifted((value) => !value)}>
        Replay spring
      </Button>
    </div>
  );
}
