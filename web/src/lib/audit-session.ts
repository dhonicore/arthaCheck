/** Session-only hand-off of the already-sanitized merged audit JSON.
 * Raw uploads and redacted images are never stored here. */

import type { AuditResponse } from "./m8-types";

const KEY = "arthacheck.m8.audit";

export function saveAuditSession(audit: AuditResponse): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(audit));
  } catch {
    // Session storage can be disabled; both screens still work independently.
  }
}

export function loadAuditSession(): AuditResponse | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as AuditResponse) : null;
  } catch {
    return null;
  }
}

export function clearAuditSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // Ignore storage permission errors.
  }
}
