"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { FieldReviewWorkspace } from "@/components/loan-xray/verification-card";
import { ClauseViewer } from "@/components/loan-xray/clause-viewer";
import { Logomark } from "@/components/loan-xray/logomark";
import { PrivacyPill } from "@/components/loan-xray/privacy-pill";
import { RiskFlagCard } from "@/components/loan-xray/risk-flag-card";
import { RiskSourceRail, RiskSourceSheet } from "@/components/loan-xray/risk-source-sheet";
import { CheckProgress, CheckSteps } from "@/components/ui/check-steps";
import { MissingCheckSession } from "@/components/ui/missing-check-session";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { CtaArrow } from "@/components/ui/cta-arrow";
import {
  checkBudgetHref,
  checkCostHref,
  defaultConfirmation,
  INITIAL_CONFIRMATION,
  loadCheckSession,
  loanInputsFromAuditFields,
  sanitizeAuditForSession,
  saveCheckSession,
  sessionNeedsConfirmation,
  type CheckSession,
  type ConfirmationState,
} from "@/lib/check-session";
import { confirmAuditApi } from "@/lib/api-client";
import { getAuditFile } from "@/lib/audit-file-store";
import { summarizeLoanConditions } from "@/lib/loan-conditions";
import {
  unconfirmedRequiredFields,
  type CitationTarget,
} from "@/lib/field-review";
import { FIELD_LABELS, REQUIRED_FIELD_NAMES } from "@/lib/review-fields";
import { auditResponseFlags } from "@/lib/m8-adapters";
import { buildNegotiationMessage, whatsappHref } from "@/lib/negotiation";
import {
  buildGeneralLenderChecks,
  lenderMessageFor,
  sortFlagsByCost,
} from "@/lib/risk-questions";
import type { AuditResponse, SemanticFlag } from "@/lib/m8-types";
import {
  panelMotion,
  screenTransition,
  screenVariants,
  useReducedMotionSafe,
} from "@/lib/motion-presets";

/** Reference verdict + severity-ordered flag cards bound to the check session. */
export function CheckRisksScreen({ id }: { id: string }) {
  const router = useRouter();
  const reduceMotion = useReducedMotionSafe();
  const [session, setSession] = React.useState<CheckSession | null | undefined>(undefined);
  const [selectedFlagId, setSelectedFlagId] = React.useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [missingOpen, setMissingOpen] = React.useState(false);
  const [selectedCitation, setSelectedCitation] = React.useState<CitationTarget | null>(null);
  const [confirmation, setConfirmation] =
    React.useState<ConfirmationState>(INITIAL_CONFIRMATION);
  const [risksInputFocused, setRisksInputFocused] = React.useState(false);
  const [risksBarRevealed, setRisksBarRevealed] = React.useState(false);

  // Keep finding cards unobstructed on first paint; the sticky next-step
  // joins only after the reader starts moving, and hides while typing.
  React.useEffect(() => {
    const onScroll = () => setRisksBarRevealed(window.scrollY > 180);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  React.useEffect(() => {
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        setRisksInputFocused(true);
      }
    };
    const onFocusOut = () => setRisksInputFocused(false);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  React.useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- SSR/hydration parity requires null-first render + mount hydration */
    setSession(loadCheckSession(id));
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [id]);

  const auditForMap = session === undefined || session === null ? null : session.audit;
  const semanticById = React.useMemo(() => {
    const map = new Map<string, SemanticFlag>();
    for (const flag of auditForMap?.flags ?? []) map.set(flag.id, flag);
    return map;
  }, [auditForMap]);

  const applyConfirmedAudit = React.useCallback(
    async (next: AuditResponse) => {
      const previous = session?.audit ?? null;
      if (!previous) {
        setConfirmation(
          defaultConfirmation(
            "error",
            "The extracted figures are no longer available. Upload the offer again.",
          ),
        );
        return;
      }
      setConfirmation(defaultConfirmation("submitting"));
      try {
        const confirmed = await confirmAuditApi({ previous, fields: next.fields });
        const loan = loanInputsFromAuditFields(confirmed.fields);
        const uncertain = unconfirmedRequiredFields(confirmed.fields);
        const success = defaultConfirmation(
          uncertain.length === 0 ? "success" : "needs_info",
          uncertain.length === 0
            ? "Confirmed. Opening your loan cost…"
            : "Some required figures are still missing. Nothing is calculated until they are confirmed.",
        );
        setSession((current) => {
          if (!current) return current;
          const updated: CheckSession = {
            ...current,
            loan,
            uncertain,
            reviewVersion: current.reviewVersion + 1,
            confirmed: uncertain.length === 0,
            confirmedLoan: uncertain.length === 0 ? loan : null,
            confirmation: success,
            audit: sanitizeAuditForSession(confirmed),
            insurancePremium:
              typeof confirmed.fields.bundled_insurance?.value === "number"
                ? confirmed.fields.bundled_insurance.value
                : current.insurancePremium,
          };
          saveCheckSession(updated);
          return updated;
        });
        setConfirmation(success);
        if (uncertain.length === 0) router.push(checkCostHref(id));
      } catch (cause) {
        setConfirmation(
          defaultConfirmation(
            "error",
            cause instanceof Error
              ? cause.message
              : "These figures could not be confirmed. Nothing was calculated.",
          ),
        );
      }
    },
    [id, router, session?.audit],
  );

  if (session === undefined) {
    return <main className="app-shell py-10" aria-busy="true" />;
  }
  if (session === null) {
    return <MissingCheckSession id={id} />;
  }

  const audit = session.audit;
  const conditions = summarizeLoanConditions(audit);
  const needsConfirm = audit !== null && sessionNeedsConfirmation(session);
  const verifiedAudit = audit !== null && !needsConfirm;
  const flags = verifiedAudit ? sortFlagsByCost(auditResponseFlags(audit)) : [];
  const selectedFlag = flags.find((flag) => flag.id === selectedFlagId) ?? flags[0] ?? null;
  const selectedSemantic = selectedFlag ? semanticById.get(selectedFlag.id) ?? null : null;

  const openSource = (flagId: string) => {
    setSelectedFlagId(flagId);
    setSheetOpen(true);
  };

  const askHrefFor = (family: SemanticFlag["family"], status: SemanticFlag["status"]) => {
    const message = buildNegotiationMessage({
      findings: [{ family, status }],
      principal: session.loan.principal,
      emi: session.loan.emi ?? 0,
      tenure: session.loan.tenure,
      deductions: session.loan.deductions,
      insurancePremium: session.insurancePremium,
    });
    return message ? whatsappHref(message) : null;
  };

  // Missing extraction fields. Required gaps stay visible; optional gaps
  // collapse into one counted disclosure (reference board 5).
  const missingFields = audit
    ? (Object.keys(FIELD_LABELS) as (keyof typeof FIELD_LABELS)[]).filter(
        (name) => audit.fields[name]?.value === null || audit.fields[name]?.value === undefined,
      )
    : [];
  const missingRequired = missingFields.filter((name) =>
    (REQUIRED_FIELD_NAMES as readonly string[]).includes(name),
  );
  const missingOptional = missingFields.filter(
    (name) => !(REQUIRED_FIELD_NAMES as readonly string[]).includes(name),
  );

  const generalChecks = !audit
    ? buildGeneralLenderChecks({ deductions: session.loan.deductions, emi: session.loan.emi ?? 0 })
    : [];

  return (
    <div className="min-h-dvh bg-canvas pb-28 sm:pb-16">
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
              <span className="hidden rounded-full bg-amber-tint px-3 py-1.5 text-[12px] font-medium text-amber-ink sm:inline-flex">
                Sample data
              </span>
            )}
            <PrivacyPill active={audit !== null} shortLabel="On this device" />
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
              cost: session.loan.principal !== null || audit !== null,
              risks: session.confirmed,
              budget: false,
            }}
          />
        </div>

        {!audit ? (
          <motion.div {...panelMotion(reduceMotion)} className="mt-9 max-w-[720px]">
            <p className="text-[12px] font-medium tracking-[0.08em] text-muted-ink uppercase">
              Verdict
            </p>
            <h1 className="mt-2 font-serif text-[32px] leading-[1.1] tracking-[-0.02em] text-ink sm:text-[48px] sm:leading-[1.05]">
              Ask about these before you sign.
            </h1>
            <p className="mt-3 max-w-[62ch] text-[14px] leading-relaxed text-muted-ink sm:text-[15px]">
              Built from the figures you entered — no document checked, so nothing is flagged.
              Upload the KFS on Start to unlock clause-level checks with exact quotes.
            </p>
            <div className="mt-6 space-y-3">
              {generalChecks.map((check) => {
                const href = whatsappHref(
                  lenderMessageFor(
                    {
                      principal: session.loan.principal,
                      tenure: session.loan.tenure,
                      emi: session.loan.emi ?? 0,
                    },
                    check.question,
                  ),
                );
                return (
                  <RiskFlagCard
                    key={check.id}
                    severity="ask"
                    title={check.title}
                    impactLabel=""
                    explainer={check.explainer}
                    onViewSource={null}
                    askHref={href}
                  />
                );
              })}
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
              <Link
                href={checkBudgetHref(id)}
                className="group inline-flex min-h-12 items-center rounded-[12px] bg-ink px-6 text-[15px] font-medium text-on-ink transition-colors hover:bg-ink-hover focus-visible:outline-none"
              >
                Next: check affordability <CtaArrow />
              </Link>
              <Link
                href="/"
                className="inline-flex min-h-11 items-center text-[14px] font-medium text-ink underline decoration-underline underline-offset-4 hover:decoration-ink focus-visible:outline-none"
              >
                Back to start
              </Link>
            </div>
          </motion.div>
        ) : needsConfirm ? (
          <motion.div {...panelMotion(reduceMotion)} className="mt-9 max-w-[860px]">
            <p className="text-[12px] font-medium tracking-[0.08em] text-muted-ink uppercase">
              Verify first
            </p>
            <h1 className="mt-2 font-serif text-[32px] leading-[1.1] tracking-[-0.02em] text-ink sm:text-[48px] sm:leading-[1.05]">
              Confirm what we read.
            </h1>
            <p className="mt-3 max-w-[62ch] text-[14px] leading-relaxed text-muted-ink sm:text-[15px]">
              {session.uncertain.length} required figure{session.uncertain.length === 1 ? "" : "s"}{" "}
              still need{session.uncertain.length === 1 ? "s" : ""} your confirmation before the
              flags below can be trusted. Nothing is calculated until you confirm.
            </p>
            <div className="mt-6">
              <FieldReviewWorkspace
                key={session.reviewVersion}
                audit={audit}
                sourceType={audit.source_type}
                confirmation={confirmation}
                initialOverrides={{
                  principal: session.loan.principal,
                  emi: session.loan.emi,
                  tenure: session.loan.tenure,
                  deductions: session.loan.deductions,
                  advertised_rate: session.loan.advertisedRate,
                }}
                onConfirm={applyConfirmedAudit}
                onNeedsInfo={(message) =>
                  setConfirmation(defaultConfirmation("needs_info", message))
                }
                onOpenCitation={setSelectedCitation}
              />
            </div>
          </motion.div>
        ) : (
          <motion.div {...panelMotion(reduceMotion)} className="mt-9 grid gap-10 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] xl:gap-10">
            <div className="min-w-0">
              <p className="text-[12px] font-medium tracking-[0.08em] text-muted-ink uppercase">
                Verdict
              </p>
              <h1 className="mt-2 font-serif text-[32px] leading-[1.1] tracking-[-0.02em] text-ink sm:text-[48px] sm:leading-[1.05]">
                {conditions.risksHeading}
              </h1>
              <p className="mt-3 max-w-[62ch] text-[14px] leading-relaxed text-muted-ink sm:text-[15px]">
                {conditions.risksDetail}
              </p>

              {missingRequired.length > 0 && (
                <p role="alert" className="mt-4 rounded-[12px] border border-danger-border bg-shock-tint px-4 py-3 text-[13px] leading-relaxed text-danger">
                  Still missing: {missingRequired.map((name) => FIELD_LABELS[name]).join(", ")}.
                  Add them on Start so the maths stays honest.
                </p>
              )}

              <div className="mt-6 space-y-3">
                {flags.map((flag) => (
                  <RiskFlagCard
                    key={flag.id}
                    severity={flag.severity === "danger" ? "high" : "medium"}
                    title={flag.title}
                    impactLabel={flag.rupeeImpactLabel}
                    explainer={flag.explanation}
                    onViewSource={() => openSource(flag.id)}
                    askHref={askHrefFor(flag.family, flag.status)}
                  />
                ))}
              </div>

              {missingOptional.length > 0 && (
                <div className="mt-4">
                  <button
                    type="button"
                    aria-expanded={missingOpen}
                    onClick={() => setMissingOpen((current) => !current)}
                    className="flex min-h-12 w-full items-center justify-between gap-3 rounded-[12px] border border-dashed border-border-strong bg-transparent px-4 text-left text-[14px] text-muted-ink transition-colors hover:bg-sandbox focus-visible:outline-none"
                  >
                    <span>
                      {missingOptional.length} field{missingOptional.length === 1 ? "" : "s"} not
                      found in your document · add if you know them
                    </span>
                    <span aria-hidden="true">{missingOpen ? "▴" : "▾"}</span>
                  </button>
                  {missingOpen && (
                    <div className="mt-2 rounded-[12px] border border-hairline bg-surface p-4">
                      <ul className="space-y-1.5 text-[13px] text-label">
                        {missingOptional.map((name) => (
                          <li key={name}>· {FIELD_LABELS[name]}</li>
                        ))}
                      </ul>
                      <Link
                        href={`/?edit-check=${encodeURIComponent(id)}`}
                        className="mt-3 inline-flex min-h-11 items-center text-[13px] font-medium text-ink underline decoration-underline underline-offset-4 hover:decoration-ink focus-visible:outline-none"
                      >
                        Add them on Start →
                      </Link>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-6 hidden sm:block">
                <Link
                  href={checkBudgetHref(id)}
                  className="group inline-flex min-h-12 items-center rounded-[12px] bg-ink px-7 text-[15px] font-medium text-on-ink transition-colors hover:bg-ink-hover focus-visible:outline-none"
                >
                  Next: check affordability <CtaArrow />
                </Link>
              </div>
            </div>

            <div className="min-w-0">
              {selectedFlag && (
                <RiskSourceRail
                  title={selectedFlag.title}
                  pageLabel={
                    selectedSemantic?.source?.page != null
                      ? `page ${selectedSemantic.source.page}`
                      : null
                  }
                  quote={selectedFlag.clauseQuote || null}
                />
              )}
            </div>
          </motion.div>
        )}

        {selectedFlag && (
          <RiskSourceSheet
            open={sheetOpen}
            title={selectedFlag.title}
            pageLabel={
              selectedSemantic?.source?.page != null ? `PAGE ${selectedSemantic.source.page}` : null
            }
            quote={selectedFlag.clauseQuote || null}
            askHref={audit ? askHrefFor(selectedFlag.family, selectedFlag.status) : null}
            onClose={() => setSheetOpen(false)}
          />
        )}
      </motion.main>

      {verifiedAudit && !risksInputFocused && risksBarRevealed && (
        <AnimatePresence initial={false}>
          <motion.div
            key="risks-sticky"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
            transition={reduceMotion ? { duration: 0 } : { duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
            className="fixed inset-x-0 bottom-0 z-20 border-t border-hairline bg-canvas px-5 pt-3.5 sm:hidden" style={{ paddingBottom: "max(20px, env(safe-area-inset-bottom))" }}
          >
            <Link
              href={checkBudgetHref(id)}
              className="group flex min-h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-ink px-5 text-[15px] font-medium text-on-ink transition-colors hover:bg-ink-hover focus-visible:outline-none"
            >
              Next: check affordability <CtaArrow />
            </Link>
          </motion.div>
        </AnimatePresence>
      )}

      {needsConfirm && selectedCitation && (
        <ClauseViewer
          target={selectedCitation}
          file={getAuditFile(id)}
          sourceLabel={audit?.source_label ?? "Loan offer"}
          onClose={() => setSelectedCitation(null)}
        />
      )}
    </div>
  );
}
