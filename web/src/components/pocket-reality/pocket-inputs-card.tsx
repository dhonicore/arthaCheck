"use client";

import { Switch } from "@/components/ui/switch";
import { formatINR } from "@/lib/math";
import { SAVINGS_MICRO_NOTE } from "@/lib/survival";
import { PocketFieldStepper } from "./pocket-field-stepper";

interface PocketInputsCardProps {
  salary: number;
  expenses: number;
  existingEmis: number;
  plannedSavings: number;
  includePlannedSavings: boolean;
  onSalaryChange: (value: number) => void;
  onExpensesChange: (value: number) => void;
  onExistingEmisChange: (value: number) => void;
  onTogglePlannedSavings: (checked: boolean) => void;
}

export function PocketInputsCard({
  salary,
  expenses,
  existingEmis,
  plannedSavings,
  includePlannedSavings,
  onSalaryChange,
  onExpensesChange,
  onExistingEmisChange,
  onTogglePlannedSavings,
}: PocketInputsCardProps) {
  return (
    <section aria-labelledby="pocket-inputs-heading" className="surface-card p-5 sm:p-7">
      <header className="mb-5">
        <p className="eyebrow">Household Cashflow</p>
        <h2
          id="pocket-inputs-heading"
          className="mt-1 font-serif text-[26px] leading-[1.1] text-ink sm:text-[30px]"
        >
          Your monthly pocket
        </h2>
        <p className="mt-1 text-[13px] text-muted-ink">
          Three figures to test whether this EMI leaves breathing room.
        </p>
      </header>

      <div className="space-y-5">
        <PocketFieldStepper
          id="pocket-salary"
          label="Monthly Take-Home Salary"
          value={salary}
          onChange={onSalaryChange}
        />

        <PocketFieldStepper
          id="pocket-living-bills"
          label="Monthly Living Bills"
          sublabel="Rent, groceries, utilities"
          value={expenses}
          onChange={onExpensesChange}
        />

        <PocketFieldStepper
          id="pocket-existing-emis"
          label="Existing Loan EMIs"
          value={existingEmis}
          onChange={onExistingEmisChange}
          allowZero
        />
      </div>

      <div className="mt-6 rounded-[14px] border border-hairline bg-sandbox/70 p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <label
              htmlFor="pocket-include-savings"
              className="block cursor-pointer text-[13px] font-medium text-ink"
            >
              Include Planned Savings ({formatINR(plannedSavings)}/mo)
            </label>
            <p className="mt-0.5 text-[11px] font-medium tracking-[0.06em] text-muted-ink uppercase">
              {includePlannedSavings ? "Included in monthly buffer" : "Separate from loan EMIs"}
            </p>
          </div>
          <Switch
            id="pocket-include-savings"
            checked={includePlannedSavings}
            onCheckedChange={onTogglePlannedSavings}
            aria-label={`Include Planned Savings (${formatINR(plannedSavings)}/mo)`}
          />
        </div>
        <p className="mt-2.5 border-t border-hairline pt-2.5 text-[12px] leading-relaxed text-muted-ink">
          {SAVINGS_MICRO_NOTE}
        </p>
      </div>
    </section>
  );
}
