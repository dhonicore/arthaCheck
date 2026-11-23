"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { PrivacyPill } from "./privacy-pill";
import { ScanOfferTab } from "./scan-offer-tab";
import { ManualQuickTab } from "./manual-quick-tab";
import { KfsDiffPanel } from "./kfs-diff-panel";
import { SegmentedTabs, SegmentedPanel } from "./segmented-tabs";

export function LoanXRayScreen() {
  const [tab, setTab] = React.useState<"scan" | "manual">("scan");
  const [diffOpen, setDiffOpen] = React.useState(false);
  // A regex check has not run on arrival; the pill must not imply otherwise.
  const [scrubbedOnce, setScrubbedOnce] = React.useState(false);
  const reduceMotion = useReducedMotion();
  const panelTransition = reduceMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 400, damping: 30 };

  const handleTabChange = (nextTab: "scan" | "manual") => {
    setDiffOpen(false);
    setTab(nextTab);
  };

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="sticky top-0 z-10 border-b border-hairline bg-surface/80 px-4 py-3 backdrop-blur sm:px-6">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <span className="text-lg font-bold tracking-tight text-ink">ArthaCheck</span>
          <PrivacyPill active={scrubbedOnce} />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-14">
        <section className="mb-8 text-center sm:mb-10">
          <p className="mb-3 text-[11px] font-semibold tracking-[0.16em] text-muted-ink uppercase">
            Borrower-first loan audit
          </p>
          <h1 className="text-4xl font-semibold tracking-[-0.035em] text-ink sm:text-5xl">
            Loan X-Ray
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-base leading-relaxed text-muted-ink">
            See what your loan actually costs before sharing income details.
          </p>
        </section>

        <SegmentedTabs value={diffOpen ? null : tab} onChange={handleTabChange}>
          <AnimatePresence mode="wait">
            {diffOpen ? (
              <motion.div
                key="diff"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={panelTransition}
              >
                <KfsDiffPanel onClose={() => setDiffOpen(false)} />
              </motion.div>
            ) : (
              <motion.div
                key={tab}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={panelTransition}
              >
                <SegmentedPanel value="scan" current={tab} id="panel-scan">
                  <ScanOfferTab
                    onOpenDiff={() => setDiffOpen(true)}
                    onScrubStateChange={setScrubbedOnce}
                  />
                </SegmentedPanel>
                <SegmentedPanel value="manual" current={tab} id="panel-manual">
                  <ManualQuickTab />
                </SegmentedPanel>
              </motion.div>
            )}
          </AnimatePresence>
        </SegmentedTabs>
      </main>
    </div>
  );
}
