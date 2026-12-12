"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUpRight, Landmark } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/math";
import {
  shouldShowGovtMatcher,
  compareSchemes,
  LOAN_PURPOSE_OPTIONS,
  type LoanPurpose,
  type SchemeArea,
  type YesNo,
} from "@/lib/schemes";
import { expandMotion } from "@/lib/motion-presets";
import type { FoirZone } from "@/lib/survival";

interface GovernmentCreditCardProps {
  apr: number | null;
  foirZone: FoirZone;
  principal: number | null;
  tenure: number | null;
  totalInterestAndFees: number | null;
}

export function GovernmentCreditCard({
  apr,
  foirZone,
  principal,
  tenure,
  totalInterestAndFees,
}: GovernmentCreditCardProps) {
  const [purpose, setPurpose] = React.useState<LoanPurpose | null>(null);
  const [newActivity, setNewActivity] = React.useState<YesNo>("yes");
  const [hasDocument, setHasDocument] = React.useState<YesNo>("yes");
  const [incomeBand, setIncomeBand] = React.useState<"under_9l" | "over_9l" | "not_sure">("not_sure");
  const [area, setArea] = React.useState<SchemeArea>("not_sure");
  const reduceMotion = useReducedMotion();

  const visible = shouldShowGovtMatcher({ apr, foirZone });
  if (!visible) return null;

  if (purpose === "personal") {
    return (
      <section
        aria-labelledby="govt-collapsed-heading"
        data-testid="govt-matcher-collapsed"
        className="surface-card flex flex-wrap items-center justify-between gap-3 p-5"
      >
        <p id="govt-collapsed-heading" className="text-[13px] text-muted-ink">
          Personal loan · no government credit scheme is shown for this purpose.
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => setPurpose(null)}
          className="min-h-12 rounded-[12px] border-hairline bg-surface px-4 text-[12px] text-ink hover:bg-sandbox"
        >
          Change purpose
        </Button>
      </section>
    );
  }

  const rows = purpose
    ? compareSchemes({
        principal,
        tenure,
        apr,
        purpose,
        newActivity,
        hasOfficialDocument: hasDocument,
        annualIncome: incomeBand === "under_9l" ? 900_000 : incomeBand === "over_9l" ? 900_001 : null,
        area,
      })
    : [];

  const extraLabel =
    totalInterestAndFees !== null && Number.isFinite(totalInterestAndFees) && totalInterestAndFees > 0
      ? formatINR(Math.round(totalInterestAndFees))
      : "—";

  return (
    <section
      aria-labelledby="govt-matcher-heading"
      data-testid="govt-matcher"
      className="surface-card scroll-mt-24 p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Government credit escape hatch</p>
          <h2
            id="govt-matcher-heading"
            className="mt-1 font-serif text-[26px] leading-[1.1] text-ink sm:text-[30px]"
          >
            Is there a better door?
          </h2>
          <p className="mt-2 text-[14px] font-medium text-ink">
            This loan costs {extraLabel} extra. What do you need the money for?
          </p>
        </div>
        <Landmark className="size-5 text-muted-ink" aria-hidden="true" />
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {LOAN_PURPOSE_OPTIONS.map((option) => (
          <Button
            key={option.id}
            type="button"
            variant="outline"
            aria-pressed={purpose === option.id}
            data-testid={`govt-purpose-${option.id}`}
            onClick={() => setPurpose(option.id)}
            className={`min-h-12 rounded-pill px-4 text-[12px] font-medium transition-transform duration-150 active:scale-[0.97] motion-reduce:transition-none motion-reduce:transform-none ${
              purpose === option.id
                ? "border-ink bg-ink text-on-ink hover:bg-ink-hover hover:text-on-ink"
                : "border-hairline bg-surface text-ink hover:bg-sandbox"
            }`}
          >
            {option.label}
          </Button>
        ))}
      </div>

      <AnimatePresence initial={false}>
        {purpose && (
          <motion.div
            key="govt-detail"
            {...expandMotion(reduceMotion)}
            style={{ transformOrigin: "top center" }}
            className="overflow-hidden"
          >
            <div className="mt-6 border-t border-divider pt-5">
          <p className="eyebrow">Screening answers</p>
          <div className="mt-3 grid gap-4">
            <YesNoToggle
              id="govt-new-activity"
              label="Is this a new activity or first scheme loan?"
              value={newActivity}
              onChange={setNewActivity}
            />
            <YesNoToggle
              id="govt-official-document"
              label="Do you have the official document or registration?"
              value={hasDocument}
              onChange={setHasDocument}
            />
            <ChoiceToggle
              id="govt-income-band"
              label="Annual household income"
              value={incomeBand}
              options={[
                { id: "under_9l", label: "Up to ₹9 lakh" },
                { id: "over_9l", label: "Above ₹9 lakh" },
                { id: "not_sure", label: "Not sure" },
              ]}
              onChange={setIncomeBand}
            />
            <ChoiceToggle
              id="govt-area"
              label="Unit or home location"
              value={area}
              options={[
                { id: "urban", label: "Urban" },
                { id: "rural", label: "Rural" },
                { id: "not_sure", label: "Not sure" },
              ]}
              onChange={setArea}
            />
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-muted-ink">
            These answers only apply published scheme conditions. They never decide eligibility.
          </p>

          <div className="mt-6 grid gap-4">
            {rows.map((row) => (
              <article
                key={row.scheme.id}
                data-testid={`scheme-row-${row.scheme.id}`}
                className="flex min-w-0 flex-col justify-between rounded-[16px] border border-hairline bg-field p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="text-[14px] font-semibold text-ink">{row.scheme.name}</h3>
                  <span
                    className={`rounded-pill border px-2.5 py-1 text-[11px] font-medium ${
                      row.status === "worth_checking"
                        ? "border-mint-border bg-mint-tint text-mint-ink"
                        : row.status === "check_conditions"
                          ? "border-amber-border bg-amber-tint text-amber-ink"
                          : "border-hairline bg-surface text-muted-ink"
                    }`}
                  >
                    {row.statusLabel}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="tabular-figures font-mono text-[22px] font-medium text-ink">
                    {row.monthlySaving !== null ? `${formatINR(row.monthlySaving)}/mo` : "—"}
                  </span>
                  <span className="text-[12px] text-muted-ink">
                    {row.monthlySaving !== null ? "monthly saving" : "no comparable figure"}
                  </span>
                </div>
                {row.referenceEmi !== null && (
                  <p className="tabular-figures mt-1 font-mono text-[12px] text-label">
                    Reference EMI {formatINR(row.referenceEmi)}/mo
                  </p>
                )}

                <p className="mt-3 text-[12px] leading-relaxed text-muted-ink">{row.reason}</p>
                {row.assumption && (
                  <p className="mt-2 text-[11px] leading-relaxed text-muted-ink">{row.assumption}</p>
                )}
                <details className="mt-3 text-[11px] leading-relaxed text-muted-ink">
                  <summary className="inline-flex min-h-12 cursor-pointer items-center font-medium text-ink">
                    Official facts
                  </summary>
                  <ul className="list-disc space-y-1 pl-4">
                    {row.scheme.verifiedFacts.map((fact) => (
                      <li key={fact}>{fact}</li>
                    ))}
                  </ul>
                </details>
                <a
                  href={row.scheme.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex min-h-12 items-center gap-1 self-start text-[12px] font-medium text-ink underline underline-offset-4"
                >
                  {row.scheme.sourceLabel} (checked 2026-11-25)
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </a>
              </article>
            ))}
          </div>

          <p className="mt-5 border-t border-hairline pt-4 text-[12px] leading-relaxed text-muted-ink">
            Illustrative only: the comparison uses this loan&apos;s True APR as a common reference rate,
            not a scheme quote. Published benefits and rupee caps are from the linked official sources.
            This is not an eligibility decision, not an approval and not financial advice — verify the
            scheme&apos;s official conditions before applying.
          </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function ChoiceToggle<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: T;
  options: readonly { id: T; label: string }[];
  onChange: (next: T) => void;
}) {
  return (
    <div data-testid={id} className="rounded-[14px] border border-hairline bg-sandbox/70 p-4">
      <p id={`${id}-label`} className="text-[13px] font-medium text-label">
        {label}
      </p>
      <div role="group" aria-labelledby={`${id}-label`} className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => (
          <Button
            key={option.id}
            type="button"
            variant="outline"
            aria-pressed={value === option.id}
            onClick={() => onChange(option.id)}
            className={`min-h-12 rounded-[10px] px-3 text-[12px] transition-transform duration-150 active:scale-[0.97] motion-reduce:transition-none motion-reduce:transform-none ${
              value === option.id
                ? "border-ink bg-ink text-on-ink hover:bg-ink-hover hover:text-on-ink"
                : "border-hairline bg-surface text-ink hover:bg-field"
            }`}
          >
            {option.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

function YesNoToggle({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: YesNo;
  onChange: (next: YesNo) => void;
}) {
  return (
    <div data-testid={id} className="rounded-[14px] border border-hairline bg-sandbox/70 p-4">
      <p id={`${id}-label`} className="text-[13px] font-medium text-label">
        {label}
      </p>
      <div role="group" aria-labelledby={`${id}-label`} className="mt-2 inline-flex gap-2">
        {(["yes", "no"] as const).map((answer) => (
          <Button
            key={answer}
            type="button"
            variant="outline"
            aria-pressed={value === answer}
            onClick={() => onChange(answer)}
            className={`min-h-12 min-w-[72px] rounded-[10px] px-4 text-[12px] transition-transform duration-150 active:scale-[0.97] motion-reduce:transition-none motion-reduce:transform-none ${
              value === answer
                ? "border-ink bg-ink text-on-ink hover:bg-ink-hover hover:text-on-ink"
                : "border-hairline bg-surface text-ink hover:bg-field"
            }`}
          >
            {answer === "yes" ? "Yes" : "No"}
          </Button>
        ))}
      </div>
    </div>
  );
}
