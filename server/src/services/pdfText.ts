import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

export const NO_TEXT_MESSAGE = 'No selectable text found—enter values manually';

/** Extracts selectable text only. No OCR, no parsing, no logging of document contents. */
export async function extractPdfText(data: Uint8Array): Promise<string> {
  const document = await getDocument({ data, useSystemFonts: true }).promise;

  const pages: string[] = [];
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const content = await page.getTextContent();
    for (const item of content.items) {
      if ('str' in item && typeof item.str === 'string') pages.push(item.str);
    }
  }
  return pages.join(' ').replace(/\s+/g, ' ').trim();
}
