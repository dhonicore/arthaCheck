"use client";

import { motion, useReducedMotion } from "motion/react";
import { pressMotion } from "@/lib/motion-presets";
import { MoneyInput, RateInput } from "./money-input";
import { TenureInput } from "./tenure-input";
import { SAMPLE_LABEL, SAMPLE_OFFER } from "@/lib/sample-offer";

export interface ManualValues {
  amount: number | null;
  emi: number | null;
  tenure: number | null;
  deductions: number | null;
  advertisedRate: number | null;
}

export const EMPTY_MANUAL_VALUES: ManualValues = {
  amount: null,
  emi: null,
  tenure: null,
  deductions: null,
  advertisedRate: null,
};

export const SAMPLE_MANUAL_VALUES: ManualValues = {
  amount: SAMPLE_OFFER.principal,
  emi: SAMPLE_OFFER.emi,
  tenure: SAMPLE_OFFER.tenure,
  deductions: SAMPLE_OFFER.deductions,
  advertisedRate: SAMPLE_OFFER.advertisedRate,
};

interface ManualFormProps {
  values: ManualValues;
  onChange: (key: keyof ManualValues, value: number | null) => void;
  onClearSample: () => void;
  sampleLoaded: boolean;
}

export function ManualForm({ values, onChange, onClearSample, sampleLoaded }: ManualFormProps) {
  const reduceMotion = useReducedMotion();
  const deductionError =
    values.amount !== null && values.deductions !== null && values.deductions >= values.amount
      ? "Deductions must be less than the loan amount."
      : null;

  return (
    <section aria-labelledby="manual-form-heading" className="surface-card p-5 sm:p-8">
      <h2 id="manual-form-heading" className="sr-only">
        Rough numbers
      </h2>

      <div className="grid gap-x-5 gap-y-6 sm:grid-cols-2 xl:grid-cols-3">
        <MoneyInput
          id="manual-amount"
          label="Loan amount"
          value={values.amount}
          onChange={(value) => onChange("amount", value)}
          placeholder="1,00,000"
        />
        <MoneyInput
          id="manual-emi"
          label="Monthly EMI"
          value={values.emi}
          onChange={(value) => onChange("emi", value)}
          placeholder="5,000"
        />
        <TenureInput
          id="manual-tenure"
          label="Tenure"
          value={values.tenure}
          onChange={(value) => onChange("tenure", value)}
          placeholder="24"
        />
        <div className="sm:col-span-1 xl:col-span-2">
          <MoneyInput
            id="manual-deductions"
            label="Upfront deductions"
            value={values.deductions}
            onChange={(value) => onChange("deductions", value)}
            placeholder="0"
            optional
            allowZero
            showWords={false}
            helper="Processing fee, GST, insurance or stamp duty."
            externalError={deductionError}
          />
        </div>
        <RateInput
          id="manual-advertised-rate"
          label="Rate you were told"
          value={values.advertisedRate}
          onChange={(value) => onChange("advertisedRate", value)}
          helper="From the offer, if shown"
        />
      </div>

      {sampleLoaded && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
          <span className="rounded-pill border border-hairline bg-surface px-2.5 py-1 text-[11px] font-medium text-pill-ink">
            {SAMPLE_LABEL} values
          </span>
          <motion.button
            type="button"
            onClick={onClearSample}
            {...pressMotion(reduceMotion)}
            className="inline-flex min-h-12 items-center rounded-[10px] px-2 text-[13px] font-medium text-ink underline decoration-underline underline-offset-4 transition-colors hover:decoration-ink focus-visible:outline-none"
          >
            Clear sample
          </motion.button>
        </div>
      )}
    </section>
  );
}
