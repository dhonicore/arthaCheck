import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// The browser build needs a Worker; Node tests use the legacy build.
vi.mock("pdfjs-dist", async () => await import("pdfjs-dist/legacy/build/pdf.mjs"));

const pdf = await import("pdfjs-dist");
const { findClauseBox } = await import("@/components/loan-xray/clause-viewer");
const { extractPdfText } = await import("./pdf-text");

const PDF_PATH = new URL("../../public/sample-kfs.pdf", import.meta.url);

function bytes(): Uint8Array {
  return new Uint8Array(readFileSync(PDF_PATH));
}

describe("digital PDF extraction and clause citation regression", () => {
  it("preserves line breaks so clause quotes stay line-scoped", async () => {
    const file = new File([bytes() as BlobPart], "sample-kfs.pdf", { type: "application/pdf" });
    const text = await extractPdfText(file);
    const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);

    expect(lines).toContain("SAMPLE KFS - FICTIONAL");
    expect(lines).toContain("Validity: This offer is valid for 2 working days from the date of issue.");
    expect(lines).toContain("Rate type: Floating. Rate of interest: 14% p.a.");
    expect(lines).toContain("The loan cannot be cancelled after disbursement.");
    expect(lines).toContain("Insurance: Optional credit-life insurance of Rs.4,800 is added to the loan amount.");
    // A collapsed single blob made every flag quote the whole document and
    // broke the coordinate lookup in the citation viewer.
    expect(lines.every((line) => line.length < 200)).toBe(true);
  });

  it("matches quotes across PDF items with or without trailing spaces", () => {
    const viewport = { transform: [1, 0, 0, -1, 0, 842], scale: 1, width: 595, height: 842 };
    const make = (str: string, x: number) => ({
      str,
      transform: [1, 0, 0, 1, x, 700],
      width: 40,
      height: 10,
    });
    const quote = "The loan cannot be cancelled after disbursement.";

    const spaced = findClauseBox(
      pdf,
      [make("The loan ", 10), make("cannot be cancelled ", 60), make("after disbursement.", 160)],
      viewport,
      quote,
    );
    const unspaced = findClauseBox(
      pdf,
      [make("The loan", 10), make("cannot be cancelled", 60), make("after disbursement.", 160)],
      viewport,
      quote,
    );
    expect(spaced).not.toBeNull();
    expect(unspaced).not.toBeNull();
    expect(spaced!.width).toBeGreaterThan(100);
    expect(unspaced!.width).toBeGreaterThan(100);
    expect(findClauseBox(pdf, [make("Different", 10)], viewport, quote)).toBeNull();
  });

  it("locates a clause quote in the rendered PDF for highlighting", async () => {
    pdf.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url,
    ).toString();

    const document = await pdf.getDocument({ data: bytes() }).promise;
    const page = await document.getPage(1);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const raw = content.items as unknown as Array<Record<string, unknown>>;
    const items = raw
      .filter((item) => typeof item.str === "string")
      .map((item) => ({
        str: String(item.str),
        transform: item.transform as number[],
        width: Number(item.width),
        height: Number(item.height),
      }));

    const box = findClauseBox(pdf, items, viewport, "The loan cannot be cancelled after disbursement.");
    expect(box).not.toBeNull();
    expect(box!.page).toBe(1);
    expect(box!.width).toBeGreaterThan(0);
    expect(box!.height).toBeGreaterThan(0);
  });
});

describe("scan upload fast path", () => {
  it("encodes multi-megabyte uploads identically in chunks", async () => {
    const { fileToBase64 } = await import("./image-pii");
    const bytes = new Uint8Array(200_000);
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = i % 251;
    const file = new File([bytes as BlobPart], "scan.png", { type: "image/png" });
    const encoded = await fileToBase64(file);
    expect(Buffer.from(encoded, "base64")).toEqual(Buffer.from(bytes));
  });

  it("warms the pdf engine without throwing", async () => {
    const { warmPdfEngine } = await import("./pdf-text");
    expect(() => warmPdfEngine()).not.toThrow();
    expect(() => warmPdfEngine()).not.toThrow();
  });
});
