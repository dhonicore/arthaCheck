"use client";

import * as React from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { confirmAuditApi } from "@/lib/api-client";
import type { AuditResponse, ExtractedField } from "@/lib/m8-types";

const LABELS: Record<string, string> = {
  principal: "Sanctioned amount",
  emi: "Monthly EMI",
  tenure: "Tenure (months)",
  deductions: "Upfront deductions",
  processing_fee: "Processing fee",
  bundled_insurance: "Insurance charge",
  stamp_duty: "Stamp duty / documentation",
  other_charges: "Other charges",
  advertised_rate: "Advertised rate (% p.a.)",
};

export function VerificationCard({
  audit,
  onConfirmed,
}: {
  audit: AuditResponse;
  onConfirmed: (next: AuditResponse) => void;
}) {
  const fieldsByName = audit.fields as unknown as Record<string, ExtractedField>;
  const names = audit.needs_verification.filter((name) => name in fieldsByName);
  const [values, setValues] = React.useState<Record<string, string>>(() =>
    Object.fromEntries(
      names.map((name) => [name, fieldsByName[name]?.value === null ? "" : String(fieldsByName[name]?.value ?? "")]),
    ),
  );
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  if (names.length === 0) return null;

  const confirm = async () => {
    setError(null);
    setBusy(true);
    try {
      const fields = { ...audit.fields } as unknown as Record<string, ExtractedField>;
      for (const name of names) {
        const parsed = Number(values[name]?.replace(/[₹,\s]/g, ""));
        if (!Number.isFinite(parsed) || parsed < 0) {
          throw new Error(`Enter a valid number for ${LABELS[name] ?? name}.`);
        }
        fields[name] = {
          ...fields[name],
          value: parsed,
          confidence: "high",
          requires_confirmation: false,
        };
      }
      const next = await confirmAuditApi({ previous: audit, fields: fields as unknown as AuditResponse["fields"] });
      onConfirmed(next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "These figures could not be confirmed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-labelledby="verification-heading"
      data-testid="verification-card"
      className="mt-6 rounded-[16px] border border-amber-border bg-amber-tint/60 p-5"
    >
      <div className="flex flex-wrap items-start gap-3">
        <AlertCircle className="mt-0.5 size-5 shrink-0 text-amber-ink" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h2 id="verification-heading" className="text-[15px] font-semibold text-ink">
            Tap to verify before the math runs
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-label">
            These fields were extracted with lower confidence from the sanitized document. Check them
            against your KFS and confirm them yourself. Nothing is inferred or filled in for you.
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {names.map((name) => {
          const field = fieldsByName[name];
          return (
            <div key={name} className="rounded-[12px] border border-amber-border bg-surface p-3">
              <label htmlFor={`verify-${name}`} className="text-[12px] font-medium text-label">
                {LABELS[name] ?? name}
              </label>
              <Input
                id={`verify-${name}`}
                inputMode="decimal"
                value={values[name] ?? ""}
                onChange={(event) => setValues((current) => ({ ...current, [name]: event.target.value }))}
                className="mt-2 h-[52px] rounded-[12px] border-amber-border bg-field px-3 text-[16px] tabular-figures focus-visible:border-ink focus-visible:ring-2 focus-visible:ring-ink/15"
              />
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted-ink">
                {field?.source?.quote ? `“${field.source.quote}”` : "No source quote was found."}
                {field?.source?.page ? ` · page ${field.source.page}` : ""}
              </p>
            </div>
          );
        })}
      </div>

      <Button
        type="button"
        onClick={confirm}
        disabled={busy}
        data-testid="confirm-extracted-fields"
        className="mt-4 min-h-12 rounded-[14px] bg-ink px-5 text-[13px] text-on-ink hover:bg-ink-hover"
      >
        {busy ? "Confirming…" : "Confirm figures & calculate"}
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-[12px] leading-relaxed text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
