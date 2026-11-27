interface LogomarkProps {
  className?: string;
}

export function Logomark({ className }: LogomarkProps) {
  return (
    <svg
      viewBox="0 0 26 26"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="26" height="26" rx="8" fill="var(--logo-mark)" />
      <circle cx="13" cy="13" r="4" fill="var(--mint)" />
    </svg>
  );
}
