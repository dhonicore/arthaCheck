"use client";

import { FileText, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { RBI_CITATIONS } from "@/lib/rbi-citations";
import { citationActionLabel } from "@/lib/citation-evidence";
import type { AuditFlag } from "@/lib/rbi-audit";

interface RbiFlagCardProps {
  flag: AuditFlag;
  hasSourceDocument: boolean;
  onOpenCitation: (flag: AuditFlag) => void;
}

export function RbiFlagCard({ flag, hasSourceDocument, onOpenCitation }: RbiFlagCardProps) {
  const citation = RBI_CITATIONS[flag.citationId];
  const confirmed = flag.status === "confirmed";
  const danger = flag.severity === "danger";

  return (
    <article className="surface-card relative overflow-hidden py-5 pr-5 pl-6 sm:pl-7">
      <div
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 w-1 ${danger ? "bg-danger" : "bg-amber"}`}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Badge
          variant="outline"
          className={`h-6 text-[11px] ${danger ? "border-danger/25 text-danger" : "border-amber/30 text-amber-ink"}`}
        >
          {danger ? "High severity" : "Verify"}
        </Badge>
        <Badge
          variant={confirmed ? "destructive" : "outline"}
          className="h-6 text-[11px]"
        >
          {confirmed ? "Confirmed mismatch" : "Potential — verify"}
        </Badge>
      </div>

      <h3 className="mt-3 font-serif text-[24px] leading-[1.1] text-ink sm:text-[26px]">
        {flag.title}
      </h3>
      <p className="mt-2 max-w-[640px] text-[14px] leading-relaxed text-label">
        {flag.explanation}
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div className="min-w-0">
          <p className="text-[11px] font-medium tracking-[0.08em] text-muted-ink uppercase">
            Rupee impact
          </p>
          <p className="tabular-figures mt-1 text-[16px] text-ink">{flag.rupeeImpactLabel}</p>
          <blockquote className="mt-3 border-l-2 border-hairline pl-3 text-[13px] leading-relaxed text-label italic">
            “{flag.clauseQuote}”
          </blockquote>
        </div>
        <button
          type="button"
          onClick={() => onOpenCitation(flag)}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[12px] border border-hairline bg-surface px-4 text-[13px] font-medium text-ink transition-colors hover:bg-sandbox focus-visible:outline-none"
        >
          <FileText className="size-4 shrink-0" aria-hidden="true" />
          {citationActionLabel(hasSourceDocument)}
        </button>
      </div>

      <p className="mt-4 text-[11px] leading-relaxed text-muted-ink">
        {citation.authority} · {citation.paragraph} ·{" "}
        <a
          href={citation.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-12 items-center gap-1 underline underline-offset-4"
        >
          {citation.referenceNumber}
          <ExternalLink className="size-3" aria-hidden="true" />
        </a>
      </p>
    </article>
  );
}
