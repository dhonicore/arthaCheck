import type { SourceType } from "./m8-types";

export type CitationEvidenceMode = "pdf" | "image" | "quote";

/**
 * A citation can only show a document when one was actually attached. Pasted
 * offers have no source PDF, so they fall back to the exact quoted clause
 * instead of a fictional sample document.
 */
export function citationEvidenceMode(
  sourceType: SourceType | undefined,
  hasFile: boolean,
): CitationEvidenceMode {
  if (!hasFile) return "quote";
  return sourceType === "redacted_image" ? "image" : "pdf";
}

export function citationActionLabel(hasSourceDocument: boolean): string {
  return hasSourceDocument ? "See in PDF" : "View cited clause";
}
