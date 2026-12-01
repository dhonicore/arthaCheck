"use client";

import * as React from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import {
  expandMotion,
  pressMotion,
  screenTransition,
  screenVariants,
  useReducedMotionSafe,
} from "@/lib/motion-presets";
import { PrivacyPill } from "./privacy-pill";
import { ScanOfferTab } from "./scan-offer-tab";
import { ManualForm, EMPTY_MANUAL_VALUES, SAMPLE_MANUAL_VALUES, type ManualValues } from "./manual-form";
import { KfsDiffPanel } from "./kfs-diff-panel";
import { SegmentedTabs, SegmentedPanel } from "./segmented-tabs";
import { Logomark } from "./logomark";
import { AprPanel } from "./apr-panel";
import { MobileResultBar, useOutOfView } from "./mobile-result-bar";
import { ReceiptCard } from "@/components/loan-truth/receipt-card";
import { RbiAuditPanel } from "./rbi-audit-panel";
import { ClauseViewer } from "./clause-viewer";
import { calculateReceipt, type ReceiptInputs } from "@/lib/receipt";
import { canCalculateLoan, enteredField } from "@/lib/values";
import { auditBudgetHref, budgetRouteHref } from "@/lib/routes";
import { auditDocumentApi, computeFinanceApi, localFallbackEnabled } from "@/lib/api-client";
import { auditResponseFlags, toLoanResult } from "@/lib/m8-adapters";
import {
  deductionPrefill,
  unconfirmedRequiredFields,
  type CitationTarget,
} from "@/lib/field-review";
import { REQUIRED_FIELD_NAMES, type ReviewFieldName } from "@/lib/review-fields";
import { financeRequestKey, selectCurrentValue, type KeyedValue } from "@/lib/finance-freshness";
import type { AuditResponse, OcrSpan, SourceType } from "@/lib/m8-types";
import { saveAuditSession } from "@/lib/audit-session";
import { FieldReviewWorkspace } from "./verification-card";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { JourneyNav } from "@/components/journey/journey-nav";
import {
  SHARED_APR_LAYOUT_GROUP,
  SHARED_APR_LAYOUT_ID,
  SHARED_APR_SETTLE_MS,
} from "@/lib/motion";

type View = "entry" | "receipt" | "diff" | "audit";
type EntryTab = "scan" | "manual";

function extractFigure(text: string, pattern: RegExp): number | null {
  const match = pattern.exec(text);
  if (!match) return null;
  const value = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(value) && value > 0 ? value : null;
}

const EMI_PATTERN = /(?:EMI|equated monthly instal(?:l)?ment)[^\d]{0,16}(?:Rs\.?|₹)?\s*([\d,]+)/i;
const PRINCIPAL_PATTERN = /(?:sanctioned amount|loan amount)[^\d]{0,16}(?:Rs\.?|₹)?\s*([\d,]+)/i;
const AUDIT_FIELD_FOR_MANUAL: Record<keyof ManualValues, ReviewFieldName | null> = {
  amount: "principal",
  emi: "emi",
  tenure: "tenure",
  deductions: "deductions",
  advertisedRate: "advertised_rate",
};

/** Mobile receipt sticky: affordability first, edit second.
 *  Hides while a breakdown input holds focus so the bar never covers the
 *  keyboard or an unfocused control beneath it. Interruptible slide. */
function ReceiptStickyBar({
  emi,
  principal,
  tenure,
  deductions,
  apr,
  onEdit,
}: {
  emi: number | null;
  principal: number | null;
  tenure: number | null;
  deductions: number | null;
  apr: number | null;
  onEdit: () => void;
}) {
  const reduceMotion = useReducedMotionSafe();
  const [inputFocused, setInputFocused] = React.useState(false);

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
        setInputFocused(true);
      }
    };
    const onFocusOut = () => setInputFocused(false);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  const href =
    emi !== null
      ? budgetRouteHref(emi, { principal, tenure, deductions, apr })
      : null;
  if (inputFocused) return null;

  return (
    <AnimatePresence initial={false}>
      {!inputFocused && (
        <motion.div
          key="receipt-sticky"
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
          transition={reduceMotion ? { duration: 0 } : { duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
          className="flex items-center gap-2"
        >
          {href ? (
            <a
              href={href}
              data-testid="sticky-budget-cta"
              className="flex h-[52px] flex-1 items-center justify-center rounded-[14px] bg-ink px-4 text-[15px] font-medium text-on-ink transition-colors hover:bg-ink-hover focus-visible:outline-none"
            >
              Check affordability →
            </a>
          ) : (
            <span className="flex h-[52px] flex-1 items-center justify-center rounded-[14px] bg-ink/40 px-4 text-[15px] font-medium text-on-ink">
              Enter loan figures first
            </span>
          )}
          <motion.button
            type="button"
            data-testid="edit-loan-bar"
            onClick={onEdit}
            {...pressMotion(reduceMotion)}
            className="flex h-[52px] shrink-0 items-center justify-center rounded-[14px] border border-hairline bg-surface px-5 text-[15px] font-medium text-ink transition-colors hover:bg-sandbox focus-visible:outline-none"
          >
            Edit loan
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function LoanXRayScreen() {
  const [view, setView] = React.useState<View>("entry");
  const [tab, setTab] = React.useState<EntryTab>("scan");
  const [values, setValues] = React.useState<ManualValues>(EMPTY_MANUAL_VALUES);
  const [sampleLoaded, setSampleLoaded] = React.useState(false);
  const [scrubbedOnce, setScrubbedOnce] = React.useState(false);
  const [auditResponse, setAuditResponse] = React.useState<AuditResponse | null>(null);
  const [auditError, setAuditError] = React.useState<string | null>(null);
  const [auditing, setAuditing] = React.useState(false);
  const auditInFlight = React.useRef(false);
  const [remoteLoan, setRemoteLoan] = React.useState<
    KeyedValue<ReturnType<typeof toLoanResult>> | null
  >(null);
  // SSR-safe initial state: identical on server and client. The authoritative
  // source is only set once the Python computation resolves (or fails) in the
  // effect below, so the first render never claims a source it has not verified.
  const [financeSource, setFinanceSource] = React.useState<
    "pending" | "backend" | "fallback" | "unavailable"
  >("pending");
  const [auditFile, setAuditFile] = React.useState<File | null>(null);
  const [auditEmi, setAuditEmi] = React.useState<number | null>(null);
  const [auditPrincipal, setAuditPrincipal] = React.useState<number | null>(null);
  const [selectedCitation, setSelectedCitation] = React.useState<CitationTarget | null>(null);
  const [findingsOpen, setFindingsOpen] = React.useState(false);
  const [reviewVersion, setReviewVersion] = React.useState(0);
  const [uncertainRequired, setUncertainRequired] = React.useState<ReviewFieldName[]>([]);
  const aprRef = React.useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotionSafe();
  // The hero's float/tilt/reflection stay frozen until the shared card lands.
  const [aprTransitionLocked, setAprTransitionLocked] = React.useState(false);
  const aprUnlockTimer = React.useRef<number | null>(null);

  const unlockAprTransition = React.useCallback(() => {
    if (aprUnlockTimer.current !== null) {
      window.clearTimeout(aprUnlockTimer.current);
      aprUnlockTimer.current = null;
    }
    setAprTransitionLocked(false);
  }, []);

  const beginAprTransition = React.useCallback(() => {
    if (aprUnlockTimer.current !== null) window.clearTimeout(aprUnlockTimer.current);
    if (reduceMotion) {
      aprUnlockTimer.current = null;
      setAprTransitionLocked(false);
      return;
    }
    setAprTransitionLocked(true);
    aprUnlockTimer.current = window.setTimeout(() => {
      aprUnlockTimer.current = null;
      setAprTransitionLocked(false);
    }, SHARED_APR_SETTLE_MS);
  }, [reduceMotion]);

  React.useEffect(
    () => () => {
      if (aprUnlockTimer.current !== null) window.clearTimeout(aprUnlockTimer.current);
    },
    [],
  );

  const fields = React.useMemo(
    () => ({
      principal: enteredField(values.amount),
      emi: enteredField(values.emi),
      tenure: enteredField(values.tenure),
    }),
    [values.amount, values.emi, values.tenure],
  );
  const fieldsReady = canCalculateLoan(fields);

  const inputs: ReceiptInputs = React.useMemo(
    () => ({
      principal: values.amount ?? 0,
      emi: values.emi ?? 0,
      tenure: values.tenure ?? 0,
      deductions: values.deductions ?? 0,
    }),
    [values.amount, values.emi, values.tenure, values.deductions],
  );

  // Only principal, EMI and tenure can block the math. Optional fees and rate
  // never do, and a missing required value is never silently assumed.
  const verified = Boolean(fieldsReady && uncertainRequired.length === 0);
  const localResult = React.useMemo(
    () => (verified ? calculateReceipt(inputs) : null),
    [verified, inputs],
  );
  const loanKey = React.useMemo(
    () => financeRequestKey([inputs.principal, inputs.emi, inputs.tenure, inputs.deductions]),
    [inputs.principal, inputs.emi, inputs.tenure, inputs.deductions],
  );
  const remoteMatches = Boolean(remoteLoan && remoteLoan.key === loanKey);
  // The verified local engine renders the current inputs immediately. A
  // backend result is promoted only while its request key still matches, so a
  // slower response for older inputs can never replace newer figures.
  const result = verified ? selectCurrentValue(localResult, remoteLoan, loanKey) : null;
  const resultValid = Boolean(verified && result && result.trueApr !== null);
  // Itemisation is display-only; the authoritative deductions total is never
  // rebuilt from the parts, so the APR cannot be double counted.
  const auditBreakdown = React.useMemo(
    () => deductionPrefill(auditResponse?.fields, values.deductions ?? null).breakdown ?? undefined,
    [auditResponse, values.deductions],
  );

  // Authoritative figures come from the Python service. Until that response
  // matches the current inputs, the golden-vector local engine is shown and the
  // note below says so explicitly.
  React.useEffect(() => {
    if (!verified) return;
    let active = true;
    const key = financeRequestKey([
      inputs.principal,
      inputs.emi,
      inputs.tenure,
      inputs.deductions,
    ]);
    const timer = window.setTimeout(() => {
      setFinanceSource("pending");
      // The Python engine works in whole rupees (golden vectors). Keep paise
      // in the review UI, but normalise at this boundary so precise EMIs still
      // get an authoritative backend result instead of a schema rejection.
      const wholeRupeeEmi = Math.round(inputs.emi);
      computeFinanceApi({
        loan: {
          principal: inputs.principal,
          emi: wholeRupeeEmi,
          tenure: inputs.tenure,
          deductions: inputs.deductions,
        },
        survival: {
          salary: 40_000,
          expenses: 24_000,
          existing_emis: 3_000,
          new_emi: wholeRupeeEmi,
        },
      })
        .then((finance) => {
          if (!active) return;
          setRemoteLoan({ key, value: toLoanResult(finance.loan) });
          setFinanceSource("backend");
        })
        .catch(() => {
          if (!active) return;
          setRemoteLoan(null);
          setFinanceSource(localFallbackEnabled() ? "fallback" : "unavailable");
        });
    }, 120);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [verified, inputs.principal, inputs.emi, inputs.tenure, inputs.deductions]);
  const mobileBarOutOfView = useOutOfView(
    aprRef,
    view === "entry" && tab === "manual" && resultValid,
  );

  React.useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [view]);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("edit") !== "1") return;
    const emi = Number(params.get("emi") ?? NaN);
    const principal = Number(params.get("principal") ?? NaN);
    const tenure = Number(params.get("tenure") ?? NaN);
    const deductions = Number(params.get("deductions") ?? NaN);
    const frame = window.requestAnimationFrame(() => {
      setValues((current) => ({
        ...current,
        amount: Number.isFinite(principal) && principal > 0 ? principal : current.amount,
        emi: Number.isFinite(emi) && emi > 0 ? emi : current.emi,
        tenure: Number.isFinite(tenure) && tenure > 0 ? tenure : current.tenure,
        deductions:
          Number.isFinite(deductions) && deductions >= 0 ? deductions : current.deductions,
      }));
      setTab("manual");
      setView("entry");
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const handleFieldChange = (key: keyof ManualValues, value: number | null) => {
    setValues((current) => ({ ...current, [key]: value }));
    const fieldName = AUDIT_FIELD_FOR_MANUAL[key];
    if (fieldName && REQUIRED_FIELD_NAMES.includes(fieldName)) {
      setUncertainRequired((current) => current.filter((name) => name !== fieldName));
    }
  };

  const handleTrySample = () => {
    setValues(SAMPLE_MANUAL_VALUES);
    setSampleLoaded(true);
    setTab("manual");
    setView("entry");
    window.scrollTo({ top: 0, behavior: "auto" });
  };

  const handleClearSample = () => {
    setValues(EMPTY_MANUAL_VALUES);
    setSampleLoaded(false);
  };

  const openReceipt = () => {
    beginAprTransition();
    setView("receipt");
  };
  const openDiff = () => setView("diff");
  const closeDiff = () => setView("entry");
  const editLoan = () => {
    beginAprTransition();
    setTab("manual");
    setView("entry");
  };

  const handleAudit = async (
    text: string,
    sourceLabel: string,
    file: File | null,
    sourceType: SourceType,
    redactedImageBase64?: string,
    ocrSpans?: OcrSpan[],
  ) => {
    if (auditInFlight.current) return;
    auditInFlight.current = true;
    // No sample figures are substituted for a missing extraction. An unknown
    // value stays unknown until the user confirms or enters it.
    const emi = values.emi ?? extractFigure(text, EMI_PATTERN);
    const principal = values.amount ?? extractFigure(text, PRINCIPAL_PATTERN);
    if (sourceLabel.startsWith("Sample KFS")) {
      setValues(SAMPLE_MANUAL_VALUES);
      setSampleLoaded(true);
    }
    setAuditError(null);
    setAuditing(true);
    setAuditFile(file);
    setAuditEmi(emi);
    setAuditPrincipal(principal);
    setSelectedCitation(null);
    setFindingsOpen(false);
    setReviewVersion((current) => current + 1);
    try {
      const response = await auditDocumentApi({
        source_label: sourceLabel,
        source_type: sourceType,
        text,
        redacted_image_base64: redactedImageBase64,
        image_mime_type: redactedImageBase64 ? "image/png" : undefined,
        ocr_spans: ocrSpans,
      });
      setAuditResponse(response);
      const fieldsByName = response.fields as unknown as Record<string, {
        confidence: string;
        value: number | null;
      }>;
      const high = (name: string, fallback: number | null) =>
        fieldsByName[name]?.confidence === "high" && fieldsByName[name]?.value !== null
          ? fieldsByName[name].value
          : fallback;
      setValues((current) => ({
        ...current,
        amount: high("principal", current.amount),
        emi: high("emi", current.emi),
        tenure: high("tenure", current.tenure),
        deductions: high("deductions", current.deductions),
        advertisedRate: high("advertised_rate", current.advertisedRate),
      }));
      setUncertainRequired(unconfirmedRequiredFields(response.fields));
      setView("audit");
    } catch (cause) {
      setAuditResponse(null);
      setAuditError(
        cause instanceof Error
          ? cause.message
          : "The audit service could not be reached. No result was simulated.",
      );
      setView("entry");
    } finally {
      auditInFlight.current = false;
      setAuditing(false);
    }
  };

  const applyConfirmedAudit = (next: AuditResponse) => {
    setAuditResponse(next);
    setValues((current) => ({
      ...current,
      amount: next.fields.principal.value ?? current.amount,
      emi: next.fields.emi.value ?? current.emi,
      tenure: next.fields.tenure.value ?? current.tenure,
      deductions: next.fields.deductions.value ?? current.deductions,
      advertisedRate: next.fields.advertised_rate.value ?? current.advertisedRate,
    }));
    setUncertainRequired(unconfirmedRequiredFields(next.fields));
    setReviewVersion((current) => current + 1);
    setFindingsOpen(true);
  };

  const goBudget = () => {
    if (auditResponse) saveAuditSession(auditResponse);
    window.location.assign(
      auditBudgetHref(auditEmi ?? 0, auditPrincipal ?? 0, result?.trueApr ?? null, {
        tenure: values.tenure,
        deductions: values.deductions,
        findings: auditResponse
          ? auditResponse.flags.map((flag) => ({ family: flag.family, status: flag.status }))
          : [],
        insurancePremium:
          auditResponse?.fields.bundled_insurance.value ??
          null,
      }),
    );
  };

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="bg-canvas">
        <div className="flex h-16 items-center justify-between gap-3 px-4 sm:h-[72px] sm:px-12">
          <div className="flex min-w-0 items-center gap-2.5">
            <Logomark className="size-[26px] shrink-0" />
            <span className="truncate text-[16px] font-semibold tracking-[-0.01em] text-ink">
              ArthaCheck
            </span>
          </div>
          <div className="flex items-center gap-1 sm:gap-2">
            <PrivacyPill active={scrubbedOnce} />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <LayoutGroup id={SHARED_APR_LAYOUT_GROUP}>
        <AnimatePresence mode="popLayout" initial={false}>
        {view === "entry" && (
        <motion.main
          key="entry"
          variants={screenVariants(reduceMotion)}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={screenTransition(reduceMotion)}
          className="px-4 pt-5 pb-28 sm:px-12 sm:pt-6 xl:pb-12"
        >
          <JourneyNav
            current={1}
            hasLoan={verified}
            hasAudit={Boolean(auditResponse)}
            onGoStep={(step) => {
              if (step === 1) setView("entry");
              if (step === 2 && auditResponse) setView("audit");
              if (step === 2 && !auditResponse) setTab("scan");
            }}
          />
          <p data-testid="finance-engine-note" className="mb-3 text-[11px] text-muted-ink">
            {!verified
              ? "Add 3 numbers to see your cost. Nothing leaves this device."
              : remoteMatches && financeSource === "backend"
                ? "Checked. Figures match."
                : financeSource === "fallback"
                  ? "Checked on this device."
                  : financeSource === "unavailable"
                    ? "Checked on this device. Server unavailable."
                    : "Checking…"}
          </p>
          {auditError && (
            <div
              role="alert"
              className="mb-4 rounded-[12px] border border-danger-border bg-shock-tint px-4 py-3 text-[13px] leading-relaxed text-danger"
            >
              {auditError}
            </div>
          )}
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px] xl:items-start xl:gap-10">
            <div className="min-w-0 sm:pt-2">
              <header className="max-w-[760px]">
                <p className="eyebrow">Check a loan in a minute</p>
                <h1 className="display-heading mt-1 font-serif text-[44px] leading-[1.02] text-ink sm:text-[56px]">
                  What will this
                  <br />
                  loan cost you?
                </h1>
                <p className="mt-2.5 max-w-[560px] text-[16px] leading-[1.5] text-muted-ink">
                  {tab === "scan"
                    ? "Upload the offer to start. Or type 3 numbers — nothing leaves this device."
                    : "Three numbers are enough to start."}
                </p>
              </header>

              <div className="mt-7">
                <SegmentedTabs value={tab} onChange={setTab}>
                  <SegmentedPanel value="scan" current={tab} id="panel-scan">
                    <ScanOfferTab
                      busy={auditing}
                      onOpenDiff={openDiff}
                      onTrySample={handleTrySample}
                      onScrubStateChange={setScrubbedOnce}
                      onAudit={handleAudit}
                    />
                  </SegmentedPanel>
                  <SegmentedPanel value="manual" current={tab} id="panel-manual">
                    <ManualForm
                      values={values}
                      onChange={handleFieldChange}
                      onClearSample={handleClearSample}
                      sampleLoaded={sampleLoaded}
                    />
                  </SegmentedPanel>
                </SegmentedTabs>
              </div>
            </div>

            <div ref={aprRef} className="min-w-0 xl:mt-2">
              {verified && resultValid ? (
                <AprPanel
                  result={result}
                  fieldsReady={verified}
                  inputs={inputs}
                  advertisedRate={values.advertisedRate}
                  onOpenReceipt={openReceipt}
                  layoutId={SHARED_APR_LAYOUT_ID}
                  transitionLocked={aprTransitionLocked}
                  onSharedLayoutComplete={unlockAprTransition}
                />
              ) : (
                <section
                  aria-label="Your cost will appear here"
                  className="surface-card p-6 sm:p-7"
                >
                  <p className="text-[15px] font-medium text-ink">Your cost will appear here.</p>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-muted-ink">
                    {auditResponse && uncertainRequired.length > 0
                      ? "Confirm the 3 numbers to continue. Verification keeps the math honest."
                      : "Add the loan amount, monthly EMI and months. Or upload the offer."}
                  </p>
                  {tab === "manual" && (
                    <p className="mt-3 text-[12px] text-muted-ink">
                      No statements or guesses — only what you type is used.
                    </p>
                  )}
                </section>
              )}
            </div>
          </div>

          {mobileBarOutOfView && (
            <MobileResultBar result={result} onTap={openReceipt} />
          )}
        </motion.main>
      )}

      {view === "receipt" && (
        <motion.main
          key="receipt"
          variants={screenVariants(reduceMotion)}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={screenTransition(reduceMotion)}
          className="px-4 pt-2 pb-28 sm:px-12 sm:pt-6 xl:pb-12"
        >
          <JourneyNav
            current={1}
            hasLoan={verified}
            hasAudit={Boolean(auditResponse)}
            onGoStep={(step) => {
              if (step === 1) setView("entry");
              if (step === 2 && auditResponse) setView("audit");
            }}
          />
          <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_420px] xl:items-start xl:gap-10">
            <div className="order-2 min-w-0 xl:order-1">
              <ReceiptCard
                inputs={inputs}
                result={result}
                fieldsReady={verified}
                onEdit={editLoan}
                initialBreakdown={auditBreakdown}
              />
            </div>
            <div className="order-1 min-w-0 xl:order-2">
              <AprPanel
                result={result}
                fieldsReady={verified}
                inputs={inputs}
                advertisedRate={values.advertisedRate}
                variant="receipt"
                layoutId={SHARED_APR_LAYOUT_ID}
                transitionLocked={aprTransitionLocked}
                onSharedLayoutComplete={unlockAprTransition}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              auditResponse ? setView("audit") : ((setTab("scan"), setView("entry")))
            }
            data-testid="audit-cta-link"
            className="mt-6 inline-flex min-h-12 items-center gap-1.5 self-start px-1 text-left text-[13px] font-medium text-ink underline decoration-underline underline-offset-4 transition-colors hover:decoration-ink focus-visible:outline-none"
          >
            {auditResponse ? "Check for risky clauses →" : "Check this offer for risks →"}
          </button>

          <div
            className="fixed inset-x-0 bottom-0 z-20 border-t border-hairline bg-canvas-tint px-4 pt-3 backdrop-blur-sm xl:hidden"
            style={{ paddingBottom: "max(20px, env(safe-area-inset-bottom))" }}
          >
            <ReceiptStickyBar
              emi={verified ? inputs.emi : null}
              principal={verified ? inputs.principal : null}
              tenure={verified ? inputs.tenure : null}
              deductions={verified ? inputs.deductions : null}
              apr={result?.trueApr ?? null}
              onEdit={editLoan}
            />
          </div>
        </motion.main>
      )}

      {view === "diff" && (
        <motion.main
          key="diff"
          variants={screenVariants(reduceMotion)}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={screenTransition(reduceMotion)}
          className="px-4 pt-5 pb-12 sm:px-12 sm:pt-6"
        >
          <KfsDiffPanel onClose={closeDiff} />
        </motion.main>
      )}

      {view === "audit" && auditResponse && (
        <motion.main
          key="audit"
          variants={screenVariants(reduceMotion)}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={screenTransition(reduceMotion)}
          className="px-4 pt-5 pb-28 sm:px-12 sm:pt-6 xl:pb-12"
        >
          <JourneyNav
            current={2}
            hasLoan={verified}
            hasAudit
            onGoStep={(step) => {
              if (step === 1) setView(fieldsReady ? "receipt" : "entry");
            }}
          />
          <FieldReviewWorkspace
            key={reviewVersion}
            audit={auditResponse}
            sourceType={auditResponse.source_type}
            onConfirmed={applyConfirmedAudit}
            onOpenCitation={setSelectedCitation}
          />

          <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-hairline pt-6">
            <motion.button
              type="button"
              data-testid="toggle-findings"
              onClick={() => setFindingsOpen((current) => !current)}
              {...pressMotion(reduceMotion)}
              className="inline-flex min-h-12 items-center rounded-[14px] border border-hairline bg-surface px-5 text-[13px] font-medium text-ink transition-colors hover:bg-sandbox focus-visible:outline-none"
            >
              {findingsOpen ? "Hide warnings" : "See what to check"}
            </motion.button>
            <p className="max-w-[46ch] text-[12px] leading-relaxed text-muted-ink">
              {findingsOpen
                ? "These come from the papers, not your edits above."
                : "Confirm the numbers first. Warnings wait here."}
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
                    flags={auditResponseFlags(auditResponse)}
                    checks={auditResponse.deterministic_checks.map((check) => ({
                      ...check,
                      citationId: check.citation_id as never,
                    }))}
                    sourceLabel={auditResponse.source_label}
                    aiStatus={auditResponse.ai_status}
                    notes={auditResponse.notes}
                    emi={auditEmi}
                    hasSourceDocument={Boolean(auditFile)}
                    onBack={() => setView(fieldsReady ? "receipt" : "entry")}
                    onOpenCitation={setSelectedCitation}
                    onBudget={goBudget}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {selectedCitation && (
              <ClauseViewer
                target={selectedCitation}
                file={auditFile}
                sourceLabel={auditResponse.source_label}
                onClose={() => setSelectedCitation(null)}
              />
            )}
          </AnimatePresence>
        </motion.main>
      )}
        </AnimatePresence>
      </LayoutGroup>
    </div>
  );
}
