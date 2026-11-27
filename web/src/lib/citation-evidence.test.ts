import { describe, expect, it } from "vitest";
import { citationActionLabel, citationEvidenceMode } from "./citation-evidence";

describe("citation evidence", () => {
  it("uses quote-only evidence when no document was attached", () => {
    expect(citationEvidenceMode("pasted_text", false)).toBe("quote");
    expect(citationEvidenceMode("digital_pdf_text", false)).toBe("quote");
    expect(citationEvidenceMode("redacted_image", false)).toBe("quote");
    expect(citationActionLabel(false)).toBe("View cited clause");
  });

  it("uses the attached document when one exists", () => {
    expect(citationEvidenceMode("digital_pdf_text", true)).toBe("pdf");
    expect(citationEvidenceMode("pasted_text", true)).toBe("pdf");
    expect(citationEvidenceMode("redacted_image", true)).toBe("image");
    expect(citationActionLabel(true)).toBe("See in PDF");
  });
});
