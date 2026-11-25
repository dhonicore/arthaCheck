"use client";

import { ArrowLeft, ArrowRight, Check, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { RbiFlagCard } from "./rbi-flag-card";
import { RBI_CITATIONS } from "@/lib/rbi-citations";
import { formatINR } from "@/lib/math";
import type { AuditFlag, KfsAudit } from "@/lib/rbi-audit";

const CHECKLIST = [
  "Stripping PAN, Aadhaar & account numbers locally",
  "Extracting fee structure & APR schedule",
  "Auditing against RBI KFS borrower protections",
] as const;

interface RbiAuditPanelProps {
  audit: KfsAudit;
  emi: number | null;
  onBack: () => void;
  onOpenCitation: (flag: AuditFlag) => void;
  onBudget: () => void;
}

export function RbiAuditPanel({ audit, emi, onBack, onOpenCitation, onBudget }: RbiAuditPanelProps) {
  const ctaLabel = `Check If My Monthly Budget Can Handle ${emi === null ? "this EMI" : `${formatINR(emi)}/mo`} →`;

  return (
    <div className="pb-28 xl:pb-0">
      <header className="max-w-[820px]">
        <p className="eyebrow">RBI Red-Flag Audit</p>
        <h1 className="display-heading mt-1 font-serif text-[40px] leading-[1.05] text-ink sm:text-[52px]">
          What the KFS <em className="italic">may</em> be hiding.
        </h1>
        <p className="mt-3 max-w-[640px] text-[14px] leading-relaxed text-muted-ink">
          Potential flags are prompts to verify against the document, not legal findings. Confirmed
          mismatches are deterministic text comparisons against the cited RBI circular — verify loan
          purpose, borrower type, lender layer and contract context before treating any flag as a
          regulatory non-compliance.
        </p>
      </header>

      <section aria-labelledby="scan-checklist" className="surface-card mt-7 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="scan-checklist" className="text-[14px] font-medium text-ink">
            Scan complete
          </h2>
          <span className="tabular-figures rounded-pill bg-sandbox px-2.5 py-1 text-[11px] text-muted-ink">
            {audit.sourceLabel}
          </span>
        </div>
        <ol className="mt-4 space-y-3">
          {CHECKLIST.map((step) => (
            <li key={step} className="flex items-start gap-2.5 text-[13px] text-ink">
              <span className="mt-px flex size-5 shrink-0 items-center justify-center rounded-full bg-mint text-[#0F1411]">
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
          {audit.checks.map((check) => {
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
                      : "No flag"}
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
              {audit.flags.length} item{audit.flags.length === 1 ? "" : "s"} from the cited clause text.
            </p>
          </div>
          <ShieldAlert className="size-5 text-muted-ink" aria-hidden="true" />
        </div>

        {audit.flags.length === 0 ? (
          <div className="surface-card mt-3 p-6 text-[14px] leading-relaxed text-label">
            No red-flag wording was found in the text provided. This is not a clearance: check the
            full KFS and fee schedule before signing.
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            {audit.flags.map((flag) => (
              <RbiFlagCard key={flag.id} flag={flag} onOpenCitation={onOpenCitation} />
            ))}
          </div>
        )}
      </section>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-12 items-center gap-2 rounded-[12px] border border-hairline bg-surface px-4 text-[13px] font-medium text-ink transition-colors hover:bg-sandbox focus-visible:outline-none"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to receipt
        </button>
        <button
          type="button"
          onClick={onBudget}
          disabled={emi === null}
          className="hidden min-h-12 items-center gap-2 rounded-[12px] bg-ink px-5 text-[13px] font-medium text-light transition-colors hover:bg-[#24221C] focus-visible:outline-none disabled:opacity-45 xl:inline-flex"
        >
          {ctaLabel}
        </button>
      </div>

      <div
        className="fixed inset-x-0 bottom-0 z-20 border-t border-hairline bg-[rgba(245,244,240,0.92)] px-4 pt-4 backdrop-blur-sm xl:hidden"
        style={{ paddingBottom: "max(28px, env(safe-area-inset-bottom))" }}
      >
        <button
          type="button"
          onClick={onBudget}
          disabled={emi === null}
          className="flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-ink text-[14px] font-medium text-light transition-colors hover:bg-[#24221C] focus-visible:outline-none disabled:opacity-45"
        >
          {ctaLabel}
          <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
