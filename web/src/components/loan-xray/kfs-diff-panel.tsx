"use client";

import * as React from "react";
import { motion } from "motion/react";
import { ChevronDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MoneyInput } from "./money-input";
import { TenureInput } from "./tenure-input";
import { KfsDiffSummary } from "./result-summary";
import { calculateLoan } from "@/lib/math";

interface OfferFields {
  principal: number;
  emi: number;
  tenure: number;
  deductions: number;
  foreclosurePenalty: number;
}

const EMPTY_OFFER: OfferFields = {
  principal: 1_00_000,
  emi: 5_000,
  tenure: 24,
  deductions: 0,
  foreclosurePenalty: 0,
};

interface KfsDiffPanelProps {
  onClose: () => void;
}

export function KfsDiffPanel({ onClose }: KfsDiffPanelProps) {
  const [left, setLeft] = React.useState<OfferFields>({ ...EMPTY_OFFER });
  const [right, setRight] = React.useState<OfferFields>({
    ...EMPTY_OFFER,
    principal: 1_25_000,
    emi: 5_800,
    tenure: 30,
  });
  const [expanded, setExpanded] = React.useState({ left: false, right: false });

  const leftResult = React.useMemo(() => calculateLoan(left), [left]);
  const rightResult = React.useMemo(() => calculateLoan(right), [right]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.25 }}
      className="space-y-6"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-semibold tracking-tight text-ink">Compare two offers</h2>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label="Close comparison"
          className="touch-target"
        >
          <X className="size-5" />
        </Button>
      </div>

      {/* Results lead; the input forms follow as subordinate editors. */}
      <KfsDiffSummary
        left={leftResult}
        right={rightResult}
        leftLabel="Offer A"
        rightLabel="Offer B"
      />

      <section aria-labelledby="diff-inputs-heading" className="border-t border-hairline pt-6">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <h3 id="diff-inputs-heading" className="text-sm font-semibold text-ink">
            Adjust offer values
          </h3>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 sm:gap-8">
          <OfferFields
            id="offer-a"
            label="Offer A"
            offer={left}
            onChange={setLeft}
            open={expanded.left}
            onToggle={() => setExpanded((current) => ({ ...current, left: !current.left }))}
          />
          <OfferFields
            id="offer-b"
            label="Offer B"
            offer={right}
            onChange={setRight}
            open={expanded.right}
            onToggle={() => setExpanded((current) => ({ ...current, right: !current.right }))}
          />
        </div>
      </section>
    </motion.div>
  );
}

function OfferFields({
  id,
  label,
  offer,
  onChange,
  open,
  onToggle,
}: {
  id: string;
  label: string;
  offer: OfferFields;
  onChange: (offer: OfferFields) => void;
  open: boolean;
  onToggle: () => void;
}) {
  const update = <K extends keyof OfferFields>(key: K, value: OfferFields[K]) => {
    onChange({ ...offer, [key]: value });
  };

  return (
    <section aria-label={label}>
      <Button
        id={`${id}-trigger`}
        type="button"
        variant="ghost"
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        onClick={onToggle}
        className="touch-target flex w-full items-center justify-between gap-3 rounded-input px-3 text-left"
      >
        <span className="text-sm font-semibold text-ink">{label}</span>
        <ChevronDown
          className={`size-4 shrink-0 text-muted-ink transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </Button>
      <div
        id={`${id}-panel`}
        role="region"
        aria-labelledby={`${id}-trigger`}
        hidden={!open}
        className="space-y-4 border-b border-hairline pb-4 pt-4"
      >
        <MoneyInput
          label="Loan Amount"
          value={offer.principal}
          onChange={(v) => update("principal", v)}
          placeholder="₹1,00,000"
        />
        <MoneyInput
          label="Monthly EMI"
          value={offer.emi}
          onChange={(v) => update("emi", v)}
          placeholder="₹5,000"
        />
        <TenureInput
          label="Tenure in Months"
          value={offer.tenure}
          onChange={(v) => update("tenure", v)}
          placeholder="24"
        />
        <MoneyInput
          label="Upfront Deductions"
          value={offer.deductions}
          onChange={(v) => update("deductions", v)}
          placeholder="₹0"
        />
        <MoneyInput
          label="Foreclosure Penalty"
          value={offer.foreclosurePenalty}
          onChange={(v) => update("foreclosurePenalty", v)}
          placeholder="₹0"
        />
      </div>
    </section>
  );
}
