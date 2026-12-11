interface PrivacyPillProps {
  active: boolean;
  /** Short label for narrow screens (reference mobile boards use the short form). */
  shortLabel?: string;
}

export function PrivacyPill({ active, shortLabel }: PrivacyPillProps) {
  const full = active ? "Redacted locally" : "Local redaction ready";
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1.5 rounded-pill border border-hairline bg-surface px-2 py-[7px] text-[11.5px] font-medium text-pill-ink shadow-[0_1px_2px_rgba(20,19,15,0.03)] sm:gap-2 sm:px-3.5 sm:text-[12.5px]"
      aria-live="polite"
      aria-label={
        active
          ? "Detected identifiers redacted locally; only sanitized text and a locally redacted image may be audited, not guaranteed anonymization"
          : "Local redaction ready; manual figures stay in this browser"
      }
      title={
        active
          ? "Detected identifiers (PAN, Aadhaar, phone, email, name, address, account and related IDs) were redacted on this device — redaction, not guaranteed anonymization. Only the sanitized text and a locally redacted image may be sent for audit; the original file stays in this browser."
          : "Manual figures stay in this browser. Pasted or uploaded offers are redacted locally for detected patterns only — not guaranteed anonymization; only sanitized text and a locally redacted image may be sent for audit."
      }
    >
      <span className="size-1.5 shrink-0 rounded-full bg-pill-dot" aria-hidden="true" />
      {shortLabel ? (
        <>
          <span className="sm:hidden">{shortLabel}</span>
          <span className="hidden sm:inline">{full}</span>
        </>
      ) : (
        full
      )}
    </span>
  );
}
