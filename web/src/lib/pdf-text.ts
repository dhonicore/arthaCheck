export async function extractPdfText(file: File): Promise<string> {
  const pdf = await import("pdfjs-dist");
  // In the browser Vite resolves this package URL. Tests may pre-set an
  // absolute Node-resolvable worker path.
  if (!pdf.GlobalWorkerOptions.workerSrc) {
    pdf.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url,
    ).toString();
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const document = await pdf.getDocument({ data: bytes }).promise;
  const pages: string[] = [];

  for (let pageNumber = 1; pageNumber <= Math.min(document.numPages, 5); pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const content = await page.getTextContent();
    // Preserve PDF line breaks: the backend uses lines for clause quotes and
    // the citation viewer matches those quotes to exact page coordinates.
    const lines: string[] = [];
    let current = "";
    for (const item of content.items) {
      if ("str" in item) current += item.str;
      if ("hasEOL" in item && item.hasEOL) {
        const line = current.replace(/\s+/g, " ").trim();
        if (line) lines.push(line);
        current = "";
      }
    }
    const tail = current.replace(/\s+/g, " ").trim();
    if (tail) lines.push(tail);
    const text = lines.join("\n");
    if (text) pages.push(text);
  }

  return pages.join("\n");
}
