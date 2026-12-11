"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, Check, ShieldAlert } from "lucide-react";
import { pressMotion, riseChild, staggerParent } from "@/lib/motion-presets";
import { useReducedMotionSafe } from "@/lib/motion-presets";
import { Badge } from "@/components/ui/badge";
import { JargonTooltip } from "@/components/ui/jargon-tooltip";
import { RbiFlagCard } from "./rbi-flag-card";
import { RBI_CITATIONS } from "@/lib/rbi-citations";
import { formatINR } from "@/lib/math";
import type { AuditFlag } from "@/lib/rbi-audit";
import type { RbiCitationId } from "@/lib/rbi-citations";

const CHECKLIST = [
  "Extract text locally",
  "Redact detected PII locally",
  "Audit sanitized terms",
] as const;

interface PanelCheck {
  id: string;
  label: string;
  status:
    | "pass"
    | "potential"
    | "confirmed"
    | "insufficient_info"
    | "not_applicable"
    | "outside_scope";
  detail: string;
  citationId: RbiCitationId;
}

interface RbiAuditPanelProps {
  flags: AuditFlag[];
  checks: PanelCheck[];
  sourceLabel: string;
  aiStatus: "semantic_complete" | "semantic_unavailable" | "semantic_failed";
  notes: string[];
  emi: number | null;
  hasSourceDocument: boolean;
  onBack: () => void;
  onOpenCitation: (flag: AuditFlag) => void;
  onBudget: () => void;
}

export function RbiAuditPanel({
  flags,
  checks,
  sourceLabel,
  aiStatus,
  notes,
  emi,
  hasSourceDocument,
  onBack,
  onOpenCitation,
  onBudget,
}: RbiAuditPanelProps) {
  const ctaLabel = `Check If My Monthly Budget Can Handle ${emi === null ? "this EMI" : `${formatINR(emi)}/mo`} →`;
  const reduceMotion = useReducedMotion();
  const reduceMotionSafe = useReducedMotionSafe();
  const [inputFocused, setInputFocused] = React.useState(false);

  // The verification inputs sit above the findings on mobile: yield the
  // sticky bar while typing so it never covers a control or the keyboard.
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

  // Deterministic conclusion from counts only — no new judgment.
  const confirmedCount = flags.filter((flag) => flag.status === "confirmed").length;
  const verifyCount =
    flags.filter((flag) => flag.status === "potential").length +
    checks.filter((check) => check.status === "potential").length;
  const conclusion =
    flags.length === 0 && checks.every((check) => check.status !== "confirmed")
      ? "No red-flag wording found — still verify the full KFS before signing."
      : `${confirmedCount} confirmed mismatch${confirmedCount === 1 ? "" : "es"} · ${verifyCount} to verify against the document.`;

  return (
    <motion.div
      className="pb-28 xl:pb-0"
      variants={staggerParent(reduceMotion)}
      initial="initial"
      animate="animate"
    >
      <header className="max-w-[820px]">
        <p className="eyebrow">RBI Red-Flag Audit</p>
        <h1 className="display-heading mt-1 font-serif text-[40px] leading-[1.05] text-ink sm:text-[52px]">
          What the KFS <em className="italic">may</em> be hiding.
        </h1>
        <p className="mt-3 max-w-[640px] text-[14px] leading-relaxed text-muted-ink">
          Flags are prompts to verify against the document, not legal findings. Rule checks marked
          Mismatch are deterministic text comparisons against the cited RBI circular; a missing clause
          is shown as Not enough info, never as compliance. Verify loan purpose, borrower type, lender
          layer and contract context before treating any finding as a regulatory non-compliance.
        </p>
        <p data-testid="ai-status" className="mt-2 text-[12px] font-medium text-amber-ink">
          {aiStatus === "semantic_complete"
            ? "Semantic clause review: complete."
            : aiStatus === "semantic_failed"
              ? "Semantic clause review failed. Only deterministic checks are shown — nothing was simulated."
              : "Semantic clause review unavailable (no API key). Only deterministic checks are shown."}
          {notes.length > 0 ? ` ${notes.join(" ")}` : ""}
        </p>
        <p className="mt-1 text-[12px] leading-relaxed text-muted-ink">
          <JargonTooltip
            term="Cooling-Off Period"
            explanation={`One EMI in this offer is ${emi === null ? "—" : formatINR(emi)}. Check the KFS for the exact penalty-free exit window before signing.`}
          />{" "}
          ·{" "}
          <JargonTooltip
            term="Foreclosure"
            explanation={
              flags.find((flag) => flag.family === "foreclosure_lockin")?.rupeeImpactLabel ??
              "No foreclosure figure was found in the cited text — verify the KFS."
            }
          />
        </p>
      </header>

      <section aria-labelledby="scan-checklist" className="surface-card mt-7 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="scan-checklist" className="text-[14px] font-medium text-ink">
            Scan complete
          </h2>
          <span className="tabular-figures rounded-pill bg-sandbox px-2.5 py-1 text-[11px] text-muted-ink">
            {sourceLabel}
          </span>
        </div>
        <ol className="mt-4 space-y-3">
          {CHECKLIST.map((step) => (
            <li key={step} className="flex items-start gap-2.5 text-[13px] text-ink">
              <span className="mt-px flex size-5 shrink-0 items-center justify-center rounded-full bg-mint text-light-ink">
                <Check className="size-3" aria-hidden="true" />
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="hardcoded-checks" className="mt-8">
        <h2 id="hardcoded-checks" className="eyebrow">
          RBI rule checks
        </h2>
        <div className="mt-3 space-y-2">
          {checks.map((check) => {
            const citation = RBI_CITATIONS[check.citationId];
            const tone =
              check.status === "confirmed"
                ? "border-danger/25 text-danger"
                : check.status === "potential"
                  ? "border-amber/30 text-amber-ink"
                  : "border-hairline text-muted-ink";
            return (
              <div
                key={check.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-hairline bg-surface px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium text-ink">{check.label}</p>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-muted-ink">{check.detail}</p>
                  <p className="mt-1 text-[11px] text-muted-ink">
                    {citation.documentTitle} · {citation.paragraph} ·{" "}
                    <a
                      href={citation.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-12 items-center underline underline-offset-4"
                    >
                      official source
                    </a>
                  </p>
                </div>
                <Badge variant="outline" className={`h-6 text-[11px] ${tone}`}>
                  {check.status === "confirmed"
                    ? "Mismatch"
                    : check.status === "potential"
                      ? "Verify"
                      : check.status === "pass"
                        ? "No flag"
                        : check.status === "not_applicable"
                          ? "Not applicable"
                          : check.status === "outside_scope"
                            ? "Outside scope"
                            : "Not enough info"}
                </Badge>
              </div>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="red-flags" className="mt-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="red-flags" className="eyebrow">
              Severity-sorted flags
            </h2>
            <p className="mt-1.5 text-[13px] text-muted-ink">
              {flags.length} item{flags.length === 1 ? "" : "s"} from the cited clause text.
            </p>
          </div>
          <ShieldAlert className="size-5 text-muted-ink" aria-hidden="true" />
        </div>

        {flags.length === 0 ? (
          <div className="surface-card mt-3 p-6 text-[14px] leading-relaxed text-label">
            No red-flag wording was found in the text provided. This is not a clearance: check the
            full KFS and fee schedule before signing.
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            {flags.map((flag) => (
              <motion.div key={flag.id} variants={riseChild(reduceMotion)}>
                <RbiFlagCard
                  flag={flag}
                  hasSourceDocument={hasSourceDocument}
                  onOpenCitation={onOpenCitation}
                />
              </motion.div>
            ))}
          </div>
        )}
      </section>

      <div className="mt-8 space-y-3">
        <div
          data-testid="audit-conclusion"
          className="surface-card flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-4 sm:px-6"
        >
          <p className="text-[13px] font-medium text-ink" aria-live="polite">
            {conclusion}
          </p>
          <p className="text-[12px] leading-relaxed text-muted-ink">
            Next: take the exact clause quotes to the lender, then check affordability.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <motion.button
            type="button"
            onClick={onBack}
            {...pressMotion(reduceMotion)}
            className="inline-flex min-h-12 items-center gap-2 rounded-[12px] border border-hairline bg-surface px-4 text-[13px] font-medium text-ink transition-colors hover:bg-sandbox focus-visible:outline-none"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to receipt
          </motion.button>
          <motion.button
            type="button"
            onClick={onBudget}
            disabled={emi === null}
            {...pressMotion(reduceMotion)}
            className="hidden min-h-12 items-center gap-2 rounded-[12px] bg-ink px-5 text-[13px] font-medium text-on-ink transition-colors hover:bg-ink-hover focus-visible:outline-none disabled:opacity-45 xl:inline-flex"
          >
            {ctaLabel}
          </motion.button>
        </div>
      </div>

      {!inputFocused && (
        <div
          className="fixed inset-x-0 bottom-0 z-20 border-t border-hairline bg-canvas-tint px-4 pt-4 backdrop-blur-sm xl:hidden"
          style={{ paddingBottom: "max(28px, env(safe-area-inset-bottom))" }}
        >
          <motion.button
            type="button"
            onClick={onBudget}
            disabled={emi === null}
            data-testid="audit-sticky-budget"
            {...pressMotion(reduceMotionSafe)}
            className="flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-ink text-[14px] font-medium text-on-ink transition-colors hover:bg-ink-hover focus-visible:outline-none disabled:opacity-45"
          >
            {ctaLabel}
            <ArrowRight className="size-4" aria-hidden="true" />
          </motion.button>
        </div>
      )}
    </motion.div>
  );
}
