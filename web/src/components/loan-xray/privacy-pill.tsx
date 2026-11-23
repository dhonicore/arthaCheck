import { ShieldCheck } from "lucide-react";

interface PrivacyPillProps {
  active: boolean;
}

export function PrivacyPill({ active }: PrivacyPillProps) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-pill border border-hairline bg-surface px-3 py-1 text-xs font-medium text-muted-ink shadow-ambient"
      aria-live="polite"
      aria-label={
        active
          ? "Local regex check has run on pasted text"
          : "Local regex check has not run yet"
      }
      title={
        active
          ? "A local regex check has run on pasted text. It is not a guarantee that all personal data was found."
          : "No local PII check has run yet."
      }
    >
      <ShieldCheck
        className={`size-3.5 ${active ? "text-safe" : "text-muted-ink"}`}
        aria-hidden="true"
      />
      Local PII Scrubbing Active
    </span>
  );
}
