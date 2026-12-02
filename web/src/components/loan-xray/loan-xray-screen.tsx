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
import { ScanOfferTab, type LandingAltPanel } from "./scan-offer-tab";
import { ManualForm, EMPTY_MANUAL_VALUES, SAMPLE_MANUAL_VALUES, type ManualValues } from "./manual-form";
import { KfsDiffPanel } from "./kfs-diff-panel";
import { Logomark } from "./logomark";
import { AprPanel } from "./apr-panel";
import { ReceiptCard } from "@/components/loan-truth/receipt-card";
import { formatINR } from "@/lib/math";
import { RbiAuditPanel } from "./rbi-audit-panel";
import { ClauseViewer } from "./clause-viewer";
import { calculateReceipt, type ReceiptInputs } from "@/lib/receipt";
import { canCalculateLoan, enteredField } from "@/lib/values";
import { auditBudgetHref, budgetRouteHref } from "@/lib/routes";
import { auditDocumentApi, computeFinanceApi, localFallbackEnabled } from "@/lib/api-client";
import { auditResponseFlags, toLoanResult } from "@/lib/m8-adapters";
import {
  createCheckSession,
  isCheckId,
  loadCheckSession,
  sanitizeAuditForSession,
  saveCheckSession,
} from "@/lib/check-session";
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
import {
  SHARED_APR_LAYOUT_GROUP,
  SHARED_APR_LAYOUT_ID,
  SHARED_APR_SETTLE_MS,
} from "@/lib/motion";

type View = "entry" | "receipt" | "diff" | "audit";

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

/** Loan-conditions summary on the results screen. Purely presentational:
 *  it reuses the already-computed audit flags so nothing is re-analyzed. */
function FindingsPreview({
  flags,
  onReview,
}: {
  flags: { id: string; title: string; status: string; rupeeImpactLabel: string }[];
  onReview: () => void;
}) {
  const reduceMotion = useReducedMotionSafe();
  if (flags.length === 0) {
    return (
      <button
        type="button"
        onClick={onReview}
        className="mt-6 inline-flex min-h-12 items-center gap-1.5 self-start px-1 text-left text-[13px] font-medium text-ink underline decoration-underline underline-offset-4 transition-colors hover:decoration-ink focus-visible:outline-none"
      >
        Review the full conditions check →
      </button>
    );
  }
  const shown = flags.slice(0, 3);
  return (
    <section
      aria-labelledby="findings-preview-heading"
      className="surface-card mt-6 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p id="findings-preview-heading" className="eyebrow">
            Loan conditions to check
          </p>
          <p className="mt-1.5 text-[14px] font-medium text-ink">
            {flags.length} thing{flags.length === 1 ? "" : "s"} worth verifying in your papers
          </p>
        </div>
        <motion.button
          type="button"
          onClick={onReview}
          {...pressMotion(reduceMotion)}
          className="inline-flex min-h-12 items-center rounded-[12px] bg-ink px-4 text-[13px] font-medium text-on-ink transition-colors hover:bg-ink-hover focus-visible:outline-none"
        >
          Review all {flags.length} →
        </motion.button>
      </div>
      <ul className="mt-4 space-y-2 border-t border-divider pt-4">
        {shown.map((flag) => (
          <li key={flag.id} className="flex items-start gap-2.5 text-[13px] leading-relaxed">
            <span
              aria-hidden="true"
              className={`mt-1.5 size-2 shrink-0 rounded-full ${
                flag.status === "confirmed"
                  ? "bg-danger"
                  : flag.status === "potential"
                    ? "bg-amber"
                    : "bg-mint"
              }`}
            />
            <span className="min-w-0 flex-1 text-label">
              <span className="font-medium text-ink">{flag.title}</span>
              {flag.rupeeImpactLabel ? (
                <span className="text-muted-ink"> · {flag.rupeeImpactLabel}</span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
      {flags.length > shown.length && (
        <p className="mt-3 text-[12px] text-muted-ink">
          Plus {flags.length - shown.length} more in the full review.
        </p>
      )}
    </section>
  );
}

export function LoanXRayScreen() {
  const [view, setView] = React.useState<View>("entry");
  const [altOpen, setAltOpen] = React.useState<LandingAltPanel>(null);
  const [values, setValues] = React.useState<ManualValues>(EMPTY_MANUAL_VALUES);
  const [sampleLoaded, setSampleLoaded] = React.useState(false);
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
  const [, setFinanceSource] = React.useState<
    "pending" | "backend" | "fallback" | "unavailable"
  >("pending");
  const [auditFile, setAuditFile] = React.useState<File | null>(null);
  const [auditEmi, setAuditEmi] = React.useState<number | null>(null);
  const [auditPrincipal, setAuditPrincipal] = React.useState<number | null>(null);
  const [selectedCitation, setSelectedCitation] = React.useState<CitationTarget | null>(null);
  const [findingsOpen, setFindingsOpen] = React.useState(false);
  const [reviewVersion, setReviewVersion] = React.useState(0);
  const [uncertainRequired, setUncertainRequired] = React.useState<ReviewFieldName[]>([]);
  // Phase 2 session sync: mirrors eligible in-memory loan state into the
  // opaque tab-scoped check session so /check/[id]/* destinations can render
  // it. Visual behaviour is unchanged; this effect only writes storage.
  const mountCheckId = React.useRef<string | null>(null);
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

  // Authoritative figures come from the Python service. The verified local
  // engine renders immediately; a backend result is promoted only while its
  // request key still matches the current inputs.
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

  React.useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [view]);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const editCheck = params.get("edit-check");
    if (editCheck && isCheckId(editCheck)) {
      const session = loadCheckSession(editCheck);
      if (session) {
        mountCheckId.current = session.id;
        const frame = window.requestAnimationFrame(() => {
          setValues((current) => ({
            ...current,
            amount: session.loan.principal ?? current.amount,
            emi: session.loan.emi ?? current.emi,
            tenure: session.loan.tenure ?? current.tenure,
            deductions: session.loan.deductions ?? current.deductions,
            advertisedRate: session.loan.advertisedRate ?? current.advertisedRate,
          }));
          setSampleLoaded(session.sampleLoan);
          if (session.audit) {
            setAuditResponse(session.audit);
            setUncertainRequired(session.uncertain);
            setReviewVersion(session.reviewVersion);
          }
          setAltOpen("manual");
          setView("entry");
        });
        return () => window.cancelAnimationFrame(frame);
      }
    }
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
      setAltOpen("manual");
      setView("entry");
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  // Mirrors eligible loan state into the mount check session (no visual change).
  React.useEffect(() => {
    const hasFigures =
      values.amount !== null ||
      values.emi !== null ||
      values.tenure !== null ||
      values.deductions !== null ||
      values.advertisedRate !== null;
    if (!hasFigures) return;
    if (!mountCheckId.current) {
      mountCheckId.current = createCheckSession().id;
    }
    const id = mountCheckId.current;
    const existing = loadCheckSession(id);
    if (!existing) return;
    saveCheckSession({
      ...existing,
      loan: {
        principal: values.amount,
        emi: values.emi,
        tenure: values.tenure,
        deductions: values.deductions,
        advertisedRate: values.advertisedRate,
      },
      uncertain: uncertainRequired,
      reviewVersion,
      confirmed:
        existing.confirmed || (auditResponse !== null && uncertainRequired.length === 0),
      audit: sanitizeAuditForSession(auditResponse),
      insurancePremium:
        typeof auditResponse?.fields.bundled_insurance?.value === "number"
          ? auditResponse.fields.bundled_insurance.value
          : existing.insurancePremium,
      sampleLoan: sampleLoaded,
    });
  }, [
    values.amount,
    values.emi,
    values.tenure,
    values.deductions,
    values.advertisedRate,
    sampleLoaded,
    auditResponse,
    uncertainRequired,
    reviewVersion,
  ]);

  const handleFieldChange = (key: keyof ManualValues, value: number | null) => {    setValues((current) => ({ ...current, [key]: value }));
    const fieldName = AUDIT_FIELD_FOR_MANUAL[key];
    if (fieldName && REQUIRED_FIELD_NAMES.includes(fieldName)) {
      setUncertainRequired((current) => current.filter((name) => name !== fieldName));
    }
  };

  const handleTrySample = () => {
    setValues(SAMPLE_MANUAL_VALUES);
    setSampleLoaded(true);
    setAltOpen("manual");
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
    setAltOpen("manual");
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
          className="mx-auto w-full max-w-[700px] px-4 pt-8 pb-20 sm:pt-12"
        >
          {auditError && (
            <div
              role="alert"
              className="mb-4 rounded-[12px] border border-danger-border bg-shock-tint px-4 py-3 text-[13px] leading-relaxed text-danger"
            >
              {auditError}
            </div>
          )}
          <header className="max-w-[600px]">
            <h1 className="display-heading font-serif text-[44px] leading-[1.02] text-ink sm:text-[56px]">
              Know your loan.
              <br />
              Before you sign.
            </h1>
            <p className="mt-3 max-w-[560px] text-[16px] leading-[1.5] text-muted-ink">
              Upload your offer to see what it really costs, spot risky clauses, and check whether
              the EMI fits your life.
            </p>
          </header>

          <div className="mt-7">
            <ScanOfferTab
              busy={auditing}
              altOpen={altOpen}
              onAltOpenChange={setAltOpen}
              manualForm={
                <ManualForm
                  values={values}
                  onChange={handleFieldChange}
                  onClearSample={handleClearSample}
                  sampleLoaded={sampleLoaded}
                />
              }
              onOpenDiff={openDiff}
              onTrySample={handleTrySample}
              onAudit={handleAudit}
            />
          </div>

          <AnimatePresence initial={false}>
            {verified && resultValid && !auditing && (
              <motion.div
                key="entry-continue"
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
                transition={reduceMotion ? { duration: 0 } : { duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
                className="mt-5"
              >
                <motion.button
                  type="button"
                  data-testid="entry-see-cost"
                  onClick={openReceipt}
                  {...pressMotion(reduceMotion)}
                  className="flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-ink px-5 text-[15px] font-medium text-on-ink transition-colors hover:bg-ink-hover focus-visible:outline-none"
                >
                  See what this costs
                  <span aria-hidden="true">→</span>
                </motion.button>
                <p className="mt-2 text-center text-[12px] leading-relaxed text-muted-ink">
                  {result && result.trueApr !== null
                    ? `Your figures are verified — yearly cost ${result.trueApr.toFixed(1)}% on the money you receive.`
                    : "Your three figures are verified."}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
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
          className="mx-auto w-full max-w-[1120px] px-4 pt-2 pb-28 sm:px-8 sm:pt-6 xl:pb-12"
        >
          {verified && result && (
            <header className="mb-5 max-w-[720px]">
              <p className="eyebrow">Your loan, in rupees</p>
              <h1 className="display-heading mt-1 font-serif text-[36px] leading-[1.05] text-ink sm:text-[48px]">
                {formatINR(result.totalInterestAndFees)} extra for{" "}
                {formatINR(result.netCash)} in hand.
              </h1>
              <p className="mt-2.5 text-[15px] font-medium text-ink">
                <span className="tabular-figures">{formatINR(inputs.emi)} every month</span>
                {" for "}
                {inputs.tenure} months · You pay back{" "}
                <span className="tabular-figures">{formatINR(result.totalPayback)}</span> in total.
              </p>
              <p className="mt-2 max-w-[62ch] text-[13px] leading-relaxed text-muted-ink">
                The extra is interest plus the {formatINR(inputs.deductions)} taken upfront. The
                dark card shows the yearly rate on the money you actually receive.
              </p>
            </header>
          )}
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

          {auditResponse ? (
            <FindingsPreview
              flags={auditResponseFlags(auditResponse)}
              onReview={() => setView("audit")}
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setAltOpen(null);
                setView("entry");
              }}
              data-testid="audit-cta-link"
              className="mt-6 inline-flex min-h-12 items-center gap-1.5 self-start px-1 text-left text-[13px] font-medium text-ink underline decoration-underline underline-offset-4 transition-colors hover:decoration-ink focus-visible:outline-none"
            >
              Check this offer for risks →
            </button>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
            <button
              type="button"
              onClick={openDiff}
              className="inline-flex min-h-12 items-center self-start rounded-[10px] px-1 text-left text-[13px] font-medium text-ink underline decoration-underline underline-offset-4 transition-colors hover:decoration-ink focus-visible:outline-none"
            >
              Compare another offer →
            </button>
          </div>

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
          className="mx-auto w-full max-w-[960px] px-4 pt-5 pb-12 sm:px-8 sm:pt-6"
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
          className="mx-auto w-full max-w-[1120px] px-4 pt-5 pb-28 sm:px-8 sm:pt-6 xl:pb-12"
        >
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
              {findingsOpen ? "Hide audit findings" : "Review RBI audit findings"}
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
