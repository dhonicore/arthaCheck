interface PrivacyPillProps {
  active: boolean;
}

export function PrivacyPill({ active }: PrivacyPillProps) {
  return (
    <span
      className="inline-flex shrink-0 items-center gap-2 rounded-pill border border-hairline bg-surface px-2.5 py-[7px] text-[12.5px] font-medium text-pill-ink shadow-[0_1px_2px_rgba(20,19,15,0.03)] sm:px-3.5"
      aria-live="polite"
      aria-label={
        active
          ? "Local privacy check has run on pasted text"
          : "No local privacy check has run yet"
      }
      title={
        active
          ? "A local privacy check has run on pasted text. It is not a guarantee that all personal data was found."
          : "No local privacy check has run yet. Manual and scanned figures stay in this browser."
      }
    >
      <span className="size-1.5 shrink-0 rounded-full bg-pill-dot" aria-hidden="true" />
      {active ? "Processed on your device" : "Stays on your device"}
    </span>
  );
}
