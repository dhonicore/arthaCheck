/**
 * One fail-closed handoff between local text and the audit API.
 *
 * Both the paste and upload paths call this before `onAudit`; an unsafe result
 * means the caller must not call the API. Kept separate from the React panels
 * so the request-body privacy tests can exercise the exact decision.
 */

import { scrubPii, type ScrubResult } from "./pii-scrubber";

export type AuditTextDecision =
  | { safe: true; text: string; scrub: ScrubResult }
  | { safe: false; reason: "empty" | "residual" | "scrubber_error"; scrub?: ScrubResult };

export function prepareAuditText(raw: string): AuditTextDecision {
  if (!raw.trim()) return { safe: false, reason: "empty" };
  try {
    const scrub = scrubPii(raw);
    if (!scrub.safeToTransmit) {
      return { safe: false, reason: "residual", scrub };
    }
    return { safe: true, text: scrub.text, scrub };
  } catch {
    return { safe: false, reason: "scrubber_error" };
  }
}
