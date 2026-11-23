"use client";

import * as React from "react";
import { motion } from "motion/react";
import { MoneyInput } from "./money-input";
import { TenureInput } from "./tenure-input";
import { ResultSummary } from "./result-summary";
import { calculateLoan } from "@/lib/math";

export function ManualQuickTab() {
  const [amount, setAmount] = React.useState(1_00_000);
  const [emi, setEmi] = React.useState(5_000);
  const [tenure, setTenure] = React.useState(24);
  const [deductions, setDeductions] = React.useState(0);

  const result = React.useMemo(
    () => calculateLoan({ principal: amount, emi, tenure, deductions }),
    [amount, emi, tenure, deductions]
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-5"
    >
      <div className="grid gap-5 sm:grid-cols-3">
        <MoneyInput
          id="manual-amount"
          label="Loan Amount"
          value={amount}
          onChange={setAmount}
          placeholder="1,00,000"
          autoFocus
        />
        <MoneyInput
          id="manual-emi"
          label="Monthly EMI"
          value={emi}
          onChange={setEmi}
          placeholder="5,000"
        />
        <TenureInput
          id="manual-tenure"
          label="Tenure in Months"
          value={tenure}
          onChange={setTenure}
          placeholder="24"
        />
      </div>

      <div className="max-w-sm pt-1">
        <MoneyInput
          id="manual-deductions"
          label="Upfront deductions"
          value={deductions}
          onChange={setDeductions}
          placeholder="0"
          optional
        />
        <p className="mt-2 text-xs leading-relaxed text-muted-ink">
          Add only charges shown in your KFS — processing fee, GST, insurance or stamp duty.
        </p>
      </div>

      <ResultSummary result={result} />
    </motion.div>
  );
}
