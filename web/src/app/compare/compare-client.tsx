"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { KfsDiffPanel } from "@/components/loan-xray/kfs-diff-panel";
import { Logomark } from "@/components/loan-xray/logomark";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import {
  latestCheckId,
  loadCheckSession,
  loadCompareDraft,
  saveCompareDraft,
  type OfferDraftValues,
} from "@/lib/check-session";
import {
  panelMotion,
  screenTransition,
  screenVariants,
  useReducedMotionSafe,
} from "@/lib/motion-presets";

function offerFromLoan(loan: {
  principal: number | null;
  emi: number | null;
  tenure: number | null;
  deductions: number | null;
}): OfferDraftValues | null {
  if (loan.principal === null && loan.emi === null && loan.tenure === null) return null;
  return {
    principal: loan.principal,
    emi: loan.emi,
    tenure: loan.tenure,
    deductions: loan.deductions,
    foreclosurePenalty: null,
  };
}

/** Compare destination: A/B offers with persisted drafts. */
export function CompareScreen() {
  const reduceMotion = useReducedMotionSafe();
  const router = useRouter();
  const [seed, setSeed] = React.useState<{
    left?: OfferDraftValues | null;
    right?: OfferDraftValues | null;
    edited?: { left: boolean; right: boolean } | null;
    ready: boolean;
    backId: string | null;
  }>({ ready: false, backId: null });

  React.useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- SSR/hydration parity requires null-first render + mount hydration */
    const draft = loadCompareDraft();
    const backId = latestCheckId();
    if (draft) {
      setSeed({ left: draft.left, right: draft.right, edited: { left: draft.editedLeft, right: draft.editedRight }, ready: true, backId });
    } else {
      const session = backId ? loadCheckSession(backId) : null;
      const prefill = session ? offerFromLoan(session.loan) : null;
      setSeed({
        left: prefill ?? undefined,
        right: undefined,
        edited: prefill ? { left: true, right: false } : undefined,
        ready: true,
        backId,
      });
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="bg-canvas">
        <div className="app-shell flex h-16 items-center justify-between gap-3 sm:h-[72px]">
          <Link href="/" className="flex min-h-11 min-w-11 items-center gap-2.5 focus-visible:outline-none">
            <Logomark className="size-[26px] shrink-0" />
            <span className="truncate text-[16px] font-semibold tracking-[-0.01em] text-ink">
              ArthaCheck
            </span>
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <motion.main
        variants={screenVariants(reduceMotion)}
        initial="initial"
        animate="animate"
        transition={screenTransition(reduceMotion)}
        className="app-shell max-w-[960px] pt-2 pb-16"
      >
        <motion.div {...panelMotion(reduceMotion)}>
          <p className="eyebrow">Compare two loans</p>
          {!seed.ready ? (
            <div className="mt-6 min-h-[240px]" aria-busy="true" />
          ) : (
            <div className="mt-4">
              <KfsDiffPanel
                onClose={() => router.push(seed.backId ? `/check/${seed.backId}/cost` : "/")}
                initialLeft={seed.left}
                initialRight={seed.right}
                initialEdited={seed.edited}
                onDraftChange={(draft) =>
                  saveCompareDraft({
                    version: 1,
                    left: draft.left,
                    right: draft.right,
                    editedLeft: draft.editedLeft,
                    editedRight: draft.editedRight,
                    updatedAt: Date.now(),
                  })
                }
              />
            </div>
          )}
        </motion.div>
      </motion.main>
    </div>
  );
}
