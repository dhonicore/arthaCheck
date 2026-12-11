"use client";

import * as React from "react";
import { motion, AnimatePresence, LayoutGroup, useReducedMotion } from "motion/react";
import { MoneyInput, RateInput } from "./money-input";
import { TenureInput } from "./tenure-input";
import { IntentPanel, PastePanel, UploadPanel, type AuditHandler } from "./start-panels";
import { CtaArrow } from "@/components/ui/cta-arrow";
import { pressMotion } from "@/lib/motion-presets";
import type { LoanResult } from "@/lib/math";
import type { ReceiptInputs } from "@/lib/receipt";
import type { ManualValues } from "./manual-form";
import { SAMPLE_LABEL } from "@/lib/sample-offer";
import { cn } from "@/lib/utils";

export type StartIntent = "upload" | "paste" | "numbers";

const INTENTS: { id: StartIntent; title: string; subtitle: string }[] = [
  { id: "upload", title: "Upload a document", subtitle: "KFS PDF, screenshot or photo" },
  { id: "paste", title: "Paste a message", subtitle: "SMS or agent chat" },
  { id: "numbers", title: "Type 3 numbers", subtitle: "Fastest. Takes 20 seconds." },
];

/** Intent-first Start screen: pick one input, expand it inline, see the cost. */
export function StartScreen({
  intent,
  onIntentChange,
  values,
  onFieldChange,
  sampleLoaded,
  onClearSample,
  onTrySample,
  onCompare,
  onSeeCost,
  verified,
  resultValid,
  auditing,
  auditError,
  result,
  inputs,
  onAudit,
  onScrubStateChange,
}: {
  intent: StartIntent;
  onIntentChange: (intent: StartIntent) => void;
  values: ManualValues;
  onFieldChange: (key: keyof ManualValues, value: number | null) => void;
  sampleLoaded: boolean;
  onClearSample: () => void;
  onTrySample: () => void;
  onCompare: () => void;
  onSeeCost: () => void;
  verified: boolean;
  resultValid: boolean;
  auditing: boolean;
  auditError: string | null;
  result: LoanResult | null;
  inputs: ReceiptInputs;
  onAudit: AuditHandler;
  onScrubStateChange: (active: boolean) => void;
}) {
  const reduceMotion = useReducedMotion();
  const [optionalOpen, setOptionalOpen] = React.useState(false);
  const canSeeCost = verified && resultValid && !auditing;
  const deductionError =
    values.amount !== null && values.deductions !== null && values.deductions >= values.amount
      ? "Deductions must be less than the loan amount."
      : null;
  const liveApr = verified && result?.trueApr !== null && result ? result.trueApr : null;

  return (
    <main className="app-shell pt-7 pb-16 sm:pt-11">
        {auditError && (
          <div
            role="alert"
            className="mb-4 max-w-[720px] rounded-[12px] border border-danger-border bg-shock-tint px-4 py-3 text-[13px] leading-relaxed text-danger"
          >
            {auditError}
          </div>
        )}

        <h1 className="font-serif text-[44px] leading-[1.02] tracking-[-0.02em] text-ink sm:text-[60px] sm:leading-none">
          What do you have?
        </h1>
        <p className="mt-3 max-w-[640px] text-[16px] leading-[1.5] text-muted-ink">
          Pick one. We show what the loan really costs, what to question, and whether you can
          afford it.
        </p>

        <LayoutGroup id="start-intents">
          <div className="mt-7 grid items-start gap-4 lg:grid-cols-[1fr_1fr_1.5fr]">
            {INTENTS.map((item) => {
              const selected = intent === item.id;
              return (
                <motion.section
                  key={item.id}
                  layout={!reduceMotion}
                  transition={reduceMotion ? { duration: 0 } : { duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
                  aria-label={item.title}
                  className={cn(
                    "min-w-0 rounded-[16px] bg-surface p-5 transition-colors sm:p-[22px]",
                    selected ? "border-2 border-ink" : "border border-hairline",
                  )}
                >
                  <button
                    type="button"
                    id={`intent-${item.id}`}
                    aria-expanded={selected}
                    aria-controls={`intent-panel-${item.id}`}
                    onClick={() => onIntentChange(item.id)}
                    className="block w-full min-h-11 text-left focus-visible:outline-none"
                  >
                    <span className="block text-[17px] font-semibold text-ink">{item.title}</span>
                    <span className="mt-1.5 block text-[14px] leading-snug text-muted-ink">
                      {item.subtitle}
                    </span>
                  </button>

                  <IntentPanel open={selected} id={`intent-panel-${item.id}`} labelledBy={`intent-${item.id}`}>
                    {item.id === "upload" && (
                      <UploadPanel
                        busy={auditing}
                        onAudit={onAudit}
                        onScrubStateChange={onScrubStateChange}
                      />
                    )}
                    {item.id === "paste" && (
                      <PastePanel
                        busy={auditing}
                        onAudit={onAudit}
                        onScrubStateChange={onScrubStateChange}
                      />
                    )}
                    {item.id === "numbers" && (
                      <div>
                        <div className="grid gap-3 sm:grid-cols-3">
                          <MoneyInput
                            id="start-amount"
                            label="Loan amount"
                            value={values.amount}
                            onChange={(value) => onFieldChange("amount", value)}
                            placeholder="1,00,000"
                            showWords={false}
                            compact
                          />
                          <MoneyInput
                            id="start-emi"
                            label="Monthly EMI"
                            value={values.emi}
                            onChange={(value) => onFieldChange("emi", value)}
                            placeholder="5,000"
                            showWords={false}
                            compact
                          />
                          <TenureInput
                            id="start-tenure"
                            label="Months"
                            value={values.tenure}
                            onChange={(value) => onFieldChange("tenure", value)}
                            placeholder="24"
                            compact
                          />
                        </div>

                        <button
                          type="button"
                          aria-expanded={optionalOpen}
                          onClick={() => setOptionalOpen((current) => !current)}
                          className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-[13px] font-medium text-ink underline decoration-underline underline-offset-4 hover:decoration-ink focus-visible:outline-none"
                        >
                          Deductions &amp; quoted rate (optional)
                          <span aria-hidden="true" className={optionalOpen ? "rotate-180" : ""}>▾</span>
                        </button>
                        <AnimatePresence initial={false}>
                          {optionalOpen && (
                            <motion.div
                              key="numbers-optional"
                              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                              animate={reduceMotion ? { opacity: 1 } : { opacity: 1, height: "auto" }}
                              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                              transition={reduceMotion ? { duration: 0 } : { duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
                              className="overflow-hidden"
                            >
                              <div className="grid gap-3 pt-1 sm:grid-cols-2">
                                <MoneyInput
                                  id="start-deductions"
                                  label="Upfront deductions"
                                  value={values.deductions}
                                  onChange={(value) => onFieldChange("deductions", value)}
                                  placeholder="0"
                                  optional
                                  allowZero
                                  showWords={false}
                                  compact
                                  helper="Processing fee, GST, insurance or stamp duty."
                                  externalError={deductionError}
                                />
                                <RateInput
                                  id="start-advertised-rate"
                                  label="Advertised rate"
                                  value={values.advertisedRate}
                                  onChange={(value) => onFieldChange("advertisedRate", value)}
                                  helper="Optional"
                                  compact
                                />
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>

                        {sampleLoaded && (
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3">
                            <span className="rounded-pill border border-hairline bg-surface px-2.5 py-1 text-[11px] font-medium text-pill-ink">
                              {SAMPLE_LABEL} values
                            </span>
                            <button
                              type="button"
                              onClick={onClearSample}
                              className="inline-flex min-h-11 items-center rounded-[10px] px-2 text-[13px] font-medium text-ink underline decoration-underline underline-offset-4 transition-colors hover:decoration-ink focus-visible:outline-none"
                            >
                              Clear sample
                            </button>
                          </div>
                        )}

                        <div className="mt-3 min-h-[20px]">
                          {liveApr !== null ? (
                            <p className="text-[13px] font-medium text-mint-ink" role="status">
                              Live: yearly cost {liveApr.toFixed(1)}% on the money you receive
                              {inputs.deductions > 0 ? "" : " · excluding upfront fees"}
                            </p>
                          ) : (
                            <p className="text-[13px] text-muted-ink">
                              Enter the 3 numbers above to see the true cost.
                            </p>
                          )}
                        </div>

                        <motion.button
                          type="button"
                          data-testid="entry-see-cost"
                          onClick={onSeeCost}
                          disabled={!canSeeCost}
                          {...pressMotion(reduceMotion)}
                          className="group mt-2 flex h-[52px] w-full items-center justify-center gap-2 rounded-[12px] bg-ink px-5 text-[15px] font-medium text-on-ink transition-colors hover:bg-ink-hover focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          See what this costs
                          <CtaArrow />
                        </motion.button>
                      </div>
                    )}
                  </IntentPanel>
                </motion.section>
              );
            })}
          </div>
        </LayoutGroup>

        <div className="mt-7 flex flex-wrap gap-3">
          <motion.button
            type="button"
            onClick={onTrySample}
            disabled={auditing}
            {...pressMotion(reduceMotion)}
            className="inline-flex min-h-11 items-center rounded-full border border-field-border bg-surface px-[18px] py-2.5 text-[14px] font-medium text-ink transition-colors hover:bg-sandbox focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45"
          >
            Try an example
          </motion.button>
          <motion.button
            type="button"
            onClick={onCompare}
            disabled={auditing}
            {...pressMotion(reduceMotion)}
            className="inline-flex min-h-11 items-center rounded-full border border-field-border bg-surface px-[18px] py-2.5 text-[14px] font-medium text-ink transition-colors hover:bg-sandbox focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45"
          >
            Compare two loans
          </motion.button>
        </div>

        <div className="mt-7 grid gap-4 border-t border-divider pt-5 text-[13px] leading-snug text-muted-ink sm:grid-cols-3 sm:gap-4">
          <div>
            <p className="text-[14px] font-semibold text-ink">1 Cost</p>
            <p className="mt-0.5">Your true yearly rate and cash in hand.</p>
          </div>
          <div>
            <p className="text-[14px] font-semibold text-ink">2 Risks</p>
            <p className="mt-0.5">Clauses and fees to question.</p>
          </div>
          <div>
            <p className="text-[14px] font-semibold text-ink">3 Affordability</p>
            <p className="mt-0.5">Whether the EMI fits your month.</p>
          </div>
        </div>
        <p className="mt-5 max-w-[640px] text-[13px] leading-relaxed text-muted-ink">
          Documents are read and redacted on this device. Only sanitized text and a locally redacted
          image may be sent for analysis. Redaction is pattern/context based — not guaranteed
          anonymization; manual entry is always available.
        </p>
    </main>
  );
}
