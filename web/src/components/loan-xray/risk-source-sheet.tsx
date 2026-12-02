"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { drawerDragMotion, drawerMotion, pressMotion, useReducedMotionSafe } from "@/lib/motion-presets";

/**
 * Reference source evidence (boards 5/8): a persistent side rail on desktop
 * and a drag-dismissable bottom sheet on mobile. Content is the cited clause
 * plus an honest non-advice note; the lender action opens WhatsApp with the
 * exact question.
 */
export function RiskSourceRail({
  title,
  pageLabel,
  quote,
}: {
  title: string;
  pageLabel: string | null;
  quote: string | null;
}) {
  return (
    <aside aria-label="Source clause" className="hidden lg:block">
      <div className="rounded-[20px] bg-surface p-6 shadow-card lg:sticky lg:top-6">
        <p className="text-[12px] font-medium tracking-[0.08em] text-muted-ink uppercase">
          Source clause
        </p>
        <p className="mt-1.5 text-[13px] text-muted-ink">
          {title}
          {pageLabel ? ` · ${pageLabel}` : ""}
        </p>
        <blockquote className="mt-3.5 rounded-[12px] bg-canvas p-4 text-[14px] leading-[1.6] text-ink">
          {quote ?? "No exact quote was captured for this clause."}
        </blockquote>
        <p className="mt-3.5 text-[13px] leading-relaxed text-muted-ink">
          Not legal advice. Use this to ask better questions.
        </p>
      </div>
    </aside>
  );
}

export function RiskSourceSheet({
  open,
  title,
  pageLabel,
  quote,
  askHref,
  onClose,
}: {
  open: boolean;
  title: string;
  pageLabel: string | null;
  quote: string | null;
  askHref: string | null;
  onClose: () => void;
}) {
  const reduceMotion = useReducedMotionSafe();

  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence initial={false}>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Source clause">
          <motion.button
            type="button"
            aria-label="Close source clause"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={reduceMotion ? { duration: 0 } : { duration: 0.2 }}
            className="absolute inset-0 bg-ink/45"
          />
          <motion.section
            {...drawerMotion(reduceMotion)}
            {...drawerDragMotion(reduceMotion)}
            onDragEnd={(_event, info) => {
              if (reduceMotion) return;
              if (info.offset.y > 120 || info.velocity.y > 600) onClose();
            }}
            className="absolute inset-x-0 bottom-0 touch-pan-y rounded-t-[24px] bg-surface pt-3 pr-5 pb-7 pl-5"
          >
            <div aria-hidden="true" className="mx-auto mb-4 h-1 w-10 rounded-full bg-field-border" />
            <p className="text-[11px] font-medium tracking-[0.08em] text-muted-ink uppercase">
              Source clause{pageLabel ? ` · ${pageLabel}` : ""}
            </p>
            <h2 className="mt-1.5 text-[17px] font-bold text-ink">{title}</h2>
            <blockquote className="mt-3 rounded-[12px] bg-canvas p-3.5 text-[14px] leading-[1.6] text-ink">
              {quote ?? "No exact quote was captured for this clause."}
            </blockquote>
            <div className="mt-4 flex gap-2.5">
              <motion.button
                type="button"
                onClick={onClose}
                {...pressMotion(reduceMotion)}
                className="inline-flex min-h-12 flex-1 items-center justify-center rounded-[12px] border border-field-border bg-surface px-4 text-[14px] font-medium text-ink transition-colors hover:bg-sandbox focus-visible:outline-none"
              >
                Close
              </motion.button>
              {askHref && (
                <motion.a
                  href={askHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  {...pressMotion(reduceMotion)}
                  className="inline-flex min-h-12 flex-[1.4] items-center justify-center rounded-[12px] bg-ink px-4 text-[15px] font-medium text-on-ink transition-colors hover:bg-ink-hover focus-visible:outline-none"
                >
                  Ask your lender
                </motion.a>
              )}
            </div>
          </motion.section>
        </div>
      )}
    </AnimatePresence>
  );
}
