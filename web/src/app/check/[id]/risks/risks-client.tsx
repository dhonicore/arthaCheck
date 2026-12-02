"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ClauseViewer } from "@/components/loan-xray/clause-viewer";
import { Logomark } from "@/components/loan-xray/logomark";
import { RbiAuditPanel } from "@/components/loan-xray/rbi-audit-panel";
import { FieldReviewWorkspace } from "@/components/loan-xray/verification-card";
import { CheckProgress, CheckSteps } from "@/components/ui/check-steps";
import { MissingCheckSession } from "@/components/ui/missing-check-session";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import {
  checkBudgetHref,
  checkCostHref,
  loadCheckSession,
  sanitizeAuditForSession,
  saveCheckSession,
  type CheckSession,
} from "@/lib/check-session";
import {
  unconfirmedRequiredFields,
  type CitationTarget,
} from "@/lib/field-review";
import { auditResponseFlags } from "@/lib/m8-adapters";
import type { AuditResponse } from "@/lib/m8-types";
import {
  expandMotion,
  pressMotion,
  screenTransition,
  screenVariants,
  useReducedMotionSafe,
} from "@/lib/motion-presets";

/** Risks destination: verify-what-was-read + severity-ordered findings. */
export function CheckRisksScreen({ id }: { id: string }) {
  const reduceMotion = useReducedMotionSafe();
  const [session, setSession] = React.useState<CheckSession | null | undefined>(undefined);
  const [findingsOpen, setFindingsOpen] = React.useState(true);
  const [selectedCitation, setSelectedCitation] = React.useState<CitationTarget | null>(null);

  React.useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- SSR/hydration parity requires null-first render + mount hydration */
    setSession(loadCheckSession(id));
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [id]);

  const applyConfirmedAudit = React.useCallback(
    (next: AuditResponse) => {
      setSession((current) => {
        if (!current) return current;
        const updated: CheckSession = {
          ...current,
          loan: {
            principal: next.fields.principal.value ?? current.loan.principal,
            emi: next.fields.emi.value ?? current.loan.emi,
            tenure: next.fields.tenure.value ?? current.loan.tenure,
            deductions: next.fields.deductions.value ?? current.loan.deductions,
            advertisedRate: next.fields.advertised_rate.value ?? current.loan.advertisedRate,
          },
          uncertain: unconfirmedRequiredFields(next.fields),
          reviewVersion: current.reviewVersion + 1,
          confirmed: unconfirmedRequiredFields(next.fields).length === 0,
          audit: sanitizeAuditForSession(next),
          insurancePremium:
            typeof next.fields.bundled_insurance?.value === "number"
              ? next.fields.bundled_insurance.value
              : current.insurancePremium,
        };
        saveCheckSession(updated);
        return updated;
      });
      setFindingsOpen(true);
    },
    [],
  );

  if (session === undefined) {
    return <main className="app-shell py-10" aria-busy="true" />;
  }
  if (session === null) {
    return <MissingCheckSession id={id} />;
  }

  const audit = session.audit;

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
          <div className="flex items-center gap-2">
            {session.sampleLoan && (
              <span className="rounded-full bg-amber-tint px-3 py-1.5 text-[12px] font-medium text-amber-ink">
                Sample data
              </span>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <motion.main
        key={session.reviewVersion}
        variants={screenVariants(reduceMotion)}
        initial="initial"
        animate="animate"
        transition={screenTransition(reduceMotion)}
        className="app-shell pt-2 pb-16"
      >
        <CheckProgress active="risks" />
        <div className="mt-3 hidden sm:block">
          <CheckSteps
            id={id}
            active="risks"
            done={{
              cost: session.loan.principal !== null,
              risks: session.confirmed,
              budget: false,
            }}
          />
        </div>

        {!audit ? (
          <div className="mt-6 max-w-[62ch]">
            <p className="eyebrow">Risks</p>
            <h1 className="display-heading mt-1 font-serif text-[36px] leading-[1.05] text-ink sm:text-[48px]">
              No document checked for this session yet.
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-muted-ink">
              {session.uncertain.length > 0
                ? "Required fields are still awaiting confirmation, and no audit has run. Confirm the figures first — the math stays blocked until then."
                : "Upload a KFS or paste the offer text to run the clause audit. Nothing is simulated."}{" "}
              <Link href="/" className="text-ink underline underline-offset-4">
                Go to start →
              </Link>
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href={checkCostHref(id)}
                className="inline-flex min-h-11 items-center px-2 text-[13px] font-medium text-ink underline decoration-underline underline-offset-4 hover:decoration-ink focus-visible:outline-none"
              >
                ← Back to cost
              </Link>
              <Link
                href={checkBudgetHref(id)}
                className="inline-flex min-h-11 items-center px-2 text-[13px] font-medium text-ink underline decoration-underline underline-offset-4 hover:decoration-ink focus-visible:outline-none"
              >
                Skip to affordability →
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="mt-6">
              <FieldReviewWorkspace
                key={session.reviewVersion}
                audit={audit}
                sourceType={audit.source_type}
                onConfirmed={applyConfirmedAudit}
                onOpenCitation={setSelectedCitation}
              />
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-hairline pt-6">
              <motion.button
                type="button"
                onClick={() => setFindingsOpen((current) => !current)}
                {...pressMotion(reduceMotion)}
                className="inline-flex min-h-12 items-center rounded-[14px] border border-hairline bg-surface px-5 text-[13px] font-medium text-ink transition-colors hover:bg-sandbox focus-visible:outline-none"
              >
                {findingsOpen ? "Hide audit findings" : "Review audit findings"}
              </motion.button>
              <p className="max-w-[46ch] text-[12px] leading-relaxed text-muted-ink">
                {findingsOpen
                  ? "Findings reflect the cited clause text, not your corrections above."
                  : "Check the figures above first. The findings stay here until you need them."}
              </p>
            </div>

            <AnimatePresence initial={false}>
              {findingsOpen && (
                <motion.div
                  key="findings"
                  {...expandMotion(reduceMotion)}
                  style={{ transformOrigin: "top center" }}
                  className="overflow-hidden"
                >
                  <div className="mt-6">
                    <RbiAuditPanel
                      flags={auditResponseFlags(audit)}
                      checks={audit.deterministic_checks.map((check) => ({
                        ...check,
                        citationId: check.citation_id as never,
                      }))}
                      sourceLabel={audit.source_label}
                      aiStatus={audit.ai_status}
                      notes={audit.notes}
                      emi={session.loan.emi}
                      hasSourceDocument={false}
                      onBack={() => window.location.assign(checkCostHref(id))}
                      onOpenCitation={setSelectedCitation}
                      onBudget={() => window.location.assign(checkBudgetHref(id))}
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {selectedCitation && (
                <ClauseViewer
                  target={selectedCitation}
                  file={null}
                  sourceLabel={audit.source_label}
                  onClose={() => setSelectedCitation(null)}
                />
              )}
            </AnimatePresence>
          </>
        )}
      </motion.main>
    </div>
  );
}
