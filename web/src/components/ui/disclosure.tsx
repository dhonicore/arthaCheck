"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { ChevronDown } from "lucide-react";
import { pressMotion } from "@/lib/motion-presets";

/**
 * On-demand disclosure: a quiet trigger row that expands supporting content
 * with a short interruptible animation. Closed content stays mounted for
 * state preservation but is `inert` so it leaves keyboard order.
 */
export function Disclosure({
  id,
  title,
  meta,
  defaultOpen = false,
  children,
}: {
  id: string;
  title: string;
  meta?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(defaultOpen);
  const reduceMotion = useReducedMotion();

  return (
    <section aria-labelledby={`${id}-trigger`} className="surface-card overflow-hidden">
      <motion.button
        id={`${id}-trigger`}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((current) => !current)}
        {...pressMotion(reduceMotion)}
        className="flex min-h-[64px] w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-sandbox focus-visible:outline-none sm:px-6"
      >
        <span className="min-w-0">
          <span className="block truncate text-[15px] font-medium text-ink">{title}</span>
          {meta && <span className="tabular-figures mt-0.5 block truncate text-[12px] text-muted-ink">{meta}</span>}
        </span>
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-hairline bg-surface text-muted-ink">
          <ChevronDown
            className={`size-4 transition-transform motion-standard ${open ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </span>
      </motion.button>
      <motion.div
        id={id}
        role="region"
        aria-labelledby={`${id}-trigger`}
        initial={false}
        animate={open ? { height: "auto", opacity: 1 } : { height: 0, opacity: 0 }}
        transition={reduceMotion ? { duration: 0 } : { duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
        style={{ overflow: "hidden" }}
        inert={!open}
      >
        <div className="border-t border-divider px-5 py-5 sm:px-6">{children}</div>
      </motion.div>
    </section>
  );
}
