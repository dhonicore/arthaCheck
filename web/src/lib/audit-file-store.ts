/**
 * Tab-scoped, in-memory source-document handoff.
 *
 * The original PDF/image is needed to draw citation highlights on the Risks
 * route, but raw bytes must never be persisted. A module-level Map keeps the
 * File only for the lifetime of this tab; refresh loses it and the UI falls
 * back to the exact quote, honestly labelled.
 */
const files = new Map<string, File>();

export function rememberAuditFile(id: string, file: File | null): void {
  if (!file) {
    files.delete(id);
    return;
  }
  files.set(id, file);
}

export function getAuditFile(id: string): File | null {
  return files.get(id) ?? null;
}

export function forgetAuditFile(id: string): void {
  files.delete(id);
}
