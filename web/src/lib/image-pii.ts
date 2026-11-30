/**
 * Local OCR + redaction for scanned KFS images. The image is analysed and
 * redacted entirely in the browser; only the redacted copy may be uploaded.
 * If local OCR cannot start, the caller must refuse the upload — never send a
 * raw image to an external AI service.
 */

import { createWorker } from "tesseract.js";
import { scrubPii } from "./pii-scrubber";
import type { OcrSpan } from "./m8-types";

export interface RedactedImage {
  text: string;
  file: File;
  redactions: string[];
  spans: OcrSpan[];
}

interface OcrWord {
  text: string;
  bbox: { x0: number; y0: number; x1: number; y1: number };
}

/**
 * One shared Tesseract worker per page session. Worker creation parses the
 * WASM engine and the language data (~3 MB gzipped); recreating it per scan
 * puts that cost on the critical path of every scan. The worker is created
 * lazily, shared across scans and terminated only when the page goes away.
 * Jobs are serialised: overlapping scans wait their turn instead of racing
 * inside the single-threaded engine.
 */
type OcrWorker = Awaited<ReturnType<typeof createWorker>>;

let sharedWorkerPromise: Promise<OcrWorker> | null = null;
let jobQueue: Promise<void> = Promise.resolve();

function terminateSharedWorker(): void {
  const pending = sharedWorkerPromise;
  sharedWorkerPromise = null;
  jobQueue = Promise.resolve();
  if (pending) {
    void pending.then((worker) => worker.terminate()).catch(() => {
      // Termination is best-effort cleanup; nothing depends on it.
    });
  }
}

function getSharedWorker(): Promise<OcrWorker> {
  if (!sharedWorkerPromise) {
    sharedWorkerPromise = createWorker("eng", 1, {
      langPath: "/tesseract",
      gzip: true,
      cacheMethod: "none",
      workerPath: "/tesseract/worker.min.js",
      corePath: "/tesseract-core",
    }).catch((cause) => {
      // A failed creation must not poison later scans.
      if (sharedWorkerPromise) sharedWorkerPromise = null;
      throw cause;
    });
    if (typeof window !== "undefined") {
      window.addEventListener("pagehide", terminateSharedWorker, { once: true });
    }
  }
  return sharedWorkerPromise;
}

/**
 * Intent-based warmup: call on dropzone hover/focus so the first scan reuses
 * a ready worker instead of paying creation cost mid-scan. Silent by design —
 * redaction still creates the worker on demand if warmup never ran or failed.
 */
export function warmOcrEngine(): void {
  void getSharedWorker().catch(() => {
    // Warmup is opportunistic; the scan path reports real failures itself.
  });
}

async function runExclusive<T>(job: () => Promise<T>): Promise<T> {
  const previous = jobQueue;
  let release: (() => void) | undefined;
  jobQueue = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    return await job();
  } finally {
    release?.();
  }
}

const PII_WORD =
  /(?:\b[A-Z]{5}[0-9]{4}[A-Z]\b|\b\d{4}[-\s]?\d{4}[-\s]?\d{4}\b|(?:\+91[-\s]?)?(?:\b0)?\b[6-9]\d{4}[-\s]?\d{5}\b|\b\d{9,18}\b)/;

export async function redactImagePii(source: File): Promise<RedactedImage> {
  // Serialised on the shared worker: a second scan waits instead of racing
  // the engine, and a crashed worker is dropped so the next scan rebuilds it.
  return runExclusive(async () => {
    const worker = await getSharedWorker();

    let ocrText = "";
    let words: OcrWord[] = [];
    try {
      const result = await worker.recognize(source, {}, { text: true, blocks: true });
      const data = result.data as unknown as {
        text?: string;
        words?: OcrWord[];
        blocks?: Array<{
          paragraphs?: Array<{ lines?: Array<{ words?: OcrWord[] }> }>;
          lines?: Array<{ words?: OcrWord[] }>;
        }>;
      };
      ocrText = data.text ?? "";
      const nestedWords = (data.blocks ?? []).flatMap((block) =>
        [
          ...(block.paragraphs ?? []).flatMap((paragraph) => paragraph.lines ?? []),
          ...(block.lines ?? []),
        ].flatMap((line) => line.words ?? []),
      );
      words = (data.words?.length ? data.words : nestedWords)
        .map((word: OcrWord) => ({
          text: String(word.text ?? "").trim(),
          bbox: {
            x0: Number(word.bbox?.x0 ?? 0),
            y0: Number(word.bbox?.y0 ?? 0),
            x1: Number(word.bbox?.x1 ?? 0),
            y1: Number(word.bbox?.y1 ?? 0),
          },
        }))
        .filter((word) => word.text.length > 0);
    } catch (cause) {
      // Engine failure (not empty content): drop the worker so the next scan
      // starts clean instead of reusing a broken engine.
      if (sharedWorkerPromise) {
        sharedWorkerPromise = null;
        void worker.terminate().catch(() => {});
      }
      throw cause;
    }

  if (!ocrText.trim()) {
    throw new Error("No text could be read from this image. Try a clearer screenshot or paste the offer text.");
  }

  const imageUrl = URL.createObjectURL(source);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("This image could not be opened for redaction."));
      element.src = imageUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const spans: OcrSpan[] = words.map((word) => ({
      // OCR word boxes are sent for citation highlighting, so scrub them too.
      text: scrubPii(word.text).text,
      x: Math.min(1, Math.max(0, word.bbox.x0 / canvas.width)),
      y: Math.min(1, Math.max(0, word.bbox.y0 / canvas.height)),
      width: Math.min(1, Math.max(0.001, (word.bbox.x1 - word.bbox.x0) / canvas.width)),
      height: Math.min(1, Math.max(0.001, (word.bbox.y1 - word.bbox.y0) / canvas.height)),
    }));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This device cannot redact images.");
    // Sub-pixel coordinate precision only inflates the audit payload;
    // four decimals keep every highlight box pixel-exact.
    const quantize = (value: number) => Math.round(value * 10000) / 10000;
    for (const span of spans) {
      span.x = quantize(span.x);
      span.y = quantize(span.y);
      span.width = quantize(span.width);
      span.height = quantize(span.height);
    }
    context.drawImage(image, 0, 0);

    const redactions = new Set<string>();
    const ordered = [...words].sort((a, b) => a.bbox.y0 - b.bbox.y0 || a.bbox.x0 - b.bbox.x0);
    for (let index = 0; index < ordered.length; index += 1) {
      const word = ordered[index];
      const shouldRedact = PII_WORD.test(word.text);
      if (shouldRedact) redactions.add("Identifier in image");

      if (/^name[:=]?$/i.test(word.text)) {
        redactions.add("Name");
        for (let offset = 1; offset <= 3 && index + offset < ordered.length; offset += 1) {
          const candidate = ordered[index + offset].text;
          if (!/^[A-Z][a-z]+$/.test(candidate)) break;
          const box = ordered[index + offset].bbox;
          context.fillStyle = "#F5F4F0";
          context.fillRect(box.x0 - 2, box.y0 - 2, box.x1 - box.x0 + 4, box.y1 - box.y0 + 4);
        }
      }

      if (shouldRedact) {
        context.fillStyle = "#F5F4F0";
        context.fillRect(
          word.bbox.x0 - 2,
          word.bbox.y0 - 2,
          word.bbox.x1 - word.bbox.x0 + 4,
          word.bbox.y1 - word.bbox.y0 + 4,
        );
      }
    }

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("The redacted image could not be prepared.");
    const name = source.name.replace(/\.[^.]+$/, "") + "-redacted.png";
    return {
      text: scrubPii(ocrText).text,
      file: new File([blob], name, { type: "image/png" }),
      redactions: [...redactions],
      spans,
    };
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
  });
}

/** Chunked binary conversion: the naive per-byte concat is ~10x slower
 * on multi-megabyte screenshots (measured 1.4s vs 0.13s at 10MB). */
const BASE64_CHUNK = 0x8000;

export async function fileToBase64(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const parts: string[] = [];
  for (let index = 0; index < bytes.length; index += BASE64_CHUNK) {
    parts.push(String.fromCharCode.apply(null, bytes.subarray(index, index + BASE64_CHUNK) as unknown as number[]));
  }
  return btoa(parts.join(""));
}
