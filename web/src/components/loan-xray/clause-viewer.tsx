"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
import { RBI_CITATIONS } from "@/lib/rbi-citations";
import { citationEvidenceMode } from "@/lib/citation-evidence";
import { OVERLAY_FADE, drawerDragMotion, drawerMotion } from "@/lib/motion-presets";
import type { CitationTarget } from "@/lib/field-review";
import type { ClauseBox } from "@/lib/rbi-audit";

interface ClauseViewerProps {
  target: CitationTarget | null;
  file?: File | null;
  sourceLabel?: string;
  onClose: () => void;
}

type PdfModule = typeof import("pdfjs-dist");

function normalize(value: string): string {
  return value.replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
}

interface NormalizedStream {
  text: string;
  /** Item index for every character in `text`. */
  owners: number[];
}

function buildStream(
  items: Array<{ str: string }>,
  separateItems: boolean,
): NormalizedStream {
  let text = "";
  const owners: number[] = [];
  items.forEach((item, index) => {
    const normalized = normalize(item.str);
    if (!normalized) return;
    if (separateItems && text && !text.endsWith(" ") && !normalized.startsWith(" ")) {
      text += " ";
      owners.push(index);
    }
    text += normalized;
    for (let offset = 0; offset < normalized.length; offset += 1) owners.push(index);
  });
  return { text, owners };
}

export function findClauseBox(
  pdf: PdfModule,
  items: Array<{ str: string; transform: number[]; width: number; height: number }>,
  viewport: { transform: number[]; scale: number; width: number; height: number },
  quote: string,
  page = 1,
): ClauseBox | null {
  const wanted = normalize(quote);
  if (!wanted) return null;

  // PDF text items do not reliably carry spaces. Try a boundary-separated
  // stream first (the common case) and a raw concatenation second (kerning
  // splits inside a word). The owner map makes the match independent of
  // per-item whitespace collapsing, which the previous index arithmetic was not.
  let matchedIndices: Set<number> | null = null;
  for (const separate of [true, false]) {
    const stream = buildStream(items, separate);
    const index = stream.text.indexOf(wanted);
    if (index < 0) continue;
    matchedIndices = new Set(stream.owners.slice(index, index + wanted.length));
    break;
  }
  if (!matchedIndices || matchedIndices.size === 0) return null;

  const matched = items.filter((_item, index) => matchedIndices.has(index));
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const item of matched) {
    const transform = pdf.Util.transform(viewport.transform, item.transform);
    const x = transform[4];
    const baseline = transform[5];
    const width = item.width * viewport.scale;
    const height = item.height * viewport.scale;
    minX = Math.min(minX, x);
    minY = Math.min(minY, baseline - height);
    maxX = Math.max(maxX, x + width);
    maxY = Math.max(maxY, baseline);
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return null;
  return { page, x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

export function ClauseViewer({ target, file, sourceLabel, onClose }: ClauseViewerProps) {
  const reduceMotion = useReducedMotion();
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const stageRef = React.useRef<HTMLDivElement>(null);
  const [box, setBox] = React.useState<ClauseBox | null>(null);
  const [pageSize, setPageSize] = React.useState({ width: 595, height: 842 });
  const [imageUrl, setImageUrl] = React.useState<string | null>(null);
  const [imageSize, setImageSize] = React.useState({ width: 0, height: 0 });
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const evidenceMode = citationEvidenceMode(target?.sourceType, Boolean(file));

  React.useEffect(() => {
    if (!target || evidenceMode !== "image") return;
    const url = file ? URL.createObjectURL(file) : null;
    let cancelled = false;
    const prepare = async () => {
      if (!url) return;
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const element = new Image();
        element.onload = () => resolve(element);
        element.onerror = () => reject(new Error("The redacted image could not be opened."));
        element.src = url;
      });
      if (cancelled) return;
      setImageSize({ width: image.naturalWidth, height: image.naturalHeight });
      setImageUrl(url);
      setBox(target.clauseBox ?? null);
      setLoading(false);
    };
    void prepare().catch(() => {
      if (cancelled) return;
      setError("The redacted image could not be opened.");
      setLoading(false);
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [target, file, evidenceMode]);

  React.useEffect(() => {
    if (!target) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [target, onClose]);

  React.useEffect(() => {
    if (!target || evidenceMode !== "pdf") return;
    let objectUrl: string | null = null;
    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<void> } | null = null;

    const render = async () => {
      setLoading(true);
      setError(null);
      setBox(null);
      try {
        const pdf = await import("pdfjs-dist");
        pdf.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.min.mjs",
          import.meta.url,
        ).toString();
        if (file) objectUrl = URL.createObjectURL(file);
        if (!objectUrl) throw new Error("No source document is attached to this offer.");
        const document = await pdf.getDocument({ url: objectUrl }).promise;
        const pageNumber = target.clauseBox?.page ?? 1;
        const page = await document.getPage(pageNumber);
        const availableWidth = Math.min(stageRef.current?.clientWidth ?? 560, 620) - 32;
        const baseViewport = page.getViewport({ scale: 1 });
        const scale = Math.max(0.5, availableWidth / baseViewport.width);
        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        renderTask?.cancel();
        renderTask = page.render({ canvas, viewport });
        await renderTask.promise;
        renderTask = null;
        if (cancelled) return;
        setPageSize({ width: viewport.width, height: viewport.height });

        const content = await page.getTextContent();
        const items = content.items
          .filter((item) => "str" in item)
          .map((item) => ({
            str: item.str,
            transform: item.transform as number[],
            width: item.width,
            height: item.height,
          }));
        const located = findClauseBox(pdf, items, viewport, target.clauseQuote, pageNumber);
        setBox(located ?? target.clauseBox ?? null);
      } catch (cause) {
        if (cancelled) return;
        setError(
          cause instanceof Error
            ? `The PDF could not be rendered: ${cause.message}`
            : "The PDF could not be rendered.",
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void render();
    return () => {
      cancelled = true;
      renderTask?.cancel();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [target, file, evidenceMode]);

  if (!target) return null;
  const citation = target.citationId
    ? RBI_CITATIONS[target.citationId as keyof typeof RBI_CITATIONS]
    : undefined;
  const backdropTransition = reduceMotion ? { duration: 0 } : OVERLAY_FADE;
  const quoteOnly = evidenceMode === "quote";
  const sourceName =
    target.sourceType === "redacted_image"
      ? "Locally redacted scan"
      : quoteOnly
        ? "No source document attached"
        : sourceLabel ?? "Uploaded PDF";

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-stretch sm:justify-end"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={backdropTransition}
    >
      <button
        type="button"
        aria-label="Close PDF citation"
        onClick={onClose}
        className="absolute inset-0 bg-ink/30 backdrop-blur-[2px]"
      />
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-labelledby="clause-viewer-title"
        {...drawerMotion(reduceMotion)}
        {...drawerDragMotion(reduceMotion)}
        onDragEnd={(_event, info) => {
          if (reduceMotion) return;
          if (info.offset.y > 120 || info.velocity.y > 600) onClose();
        }}
        className="relative flex h-[86dvh] w-full touch-pan-y flex-col overflow-hidden rounded-t-hero bg-surface shadow-dark sm:h-full sm:w-[min(620px,55vw)] sm:rounded-none sm:border-l sm:border-hairline"
      >
        <header className="flex items-start justify-between gap-3 border-b border-hairline px-5 py-4">
          <div className="min-w-0">
            <p id="clause-viewer-title" className="eyebrow">
              {!citation ? "Source evidence" : quoteOnly ? "Cited clause" : "See in PDF"}
            </p>
            <p className="mt-1 truncate text-[14px] font-medium text-ink">
              {citation?.documentTitle ?? target.label ?? "Extracted field"}
            </p>
            <p className="tabular-figures mt-0.5 text-[11px] text-muted-ink">
              {citation
                ? `${citation.referenceNumber} · ${citation.date}`
                : quoteOnly
                  ? "From the sanitized offer"
                  : "From the attached document"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            autoFocus
            aria-label="Close citation"
            className="inline-flex size-12 shrink-0 items-center justify-center rounded-full border border-hairline bg-surface text-ink transition-colors hover:bg-sandbox focus-visible:outline-none"
          >
            <X className="size-[18px]" aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          <p className="mb-3 text-[13px] leading-relaxed text-label">
            {target.clauseQuote ? `Cited clause: “${target.clauseQuote}”` : "No source quote was captured for this field."}
          </p>
          <p className="mb-3 text-[11px] text-muted-ink">
            {sourceName}
            {!quoteOnly && <> · page {target.clauseBox?.page ?? 1}</>}
            {evidenceMode === "pdf" && (
              <> · matched locally with PDF.js; the PDF was not uploaded</>
            )}
          </p>

          {quoteOnly ? (
            <div
              data-testid="quote-only-evidence"
              className="rounded-[16px] border border-hairline bg-sandbox p-5"
            >
              <p className="eyebrow">Exact text matched</p>
              {target.clauseQuote ? (
                <blockquote className="mt-3 border-l-2 border-ink/20 pl-4 font-serif text-[21px] leading-[1.35] text-ink">
                  “{target.clauseQuote}”
                </blockquote>
              ) : (
                <p className="mt-3 text-[13px] leading-relaxed text-label">
                  This field had no source quote, so there is no exact text to show.
                </p>
              )}
              <p className="mt-4 text-[12px] leading-relaxed text-muted-ink">
                No document was attached to this offer, so there is no PDF page to highlight. Any
                text above is the exact quote the audit matched from the sanitized offer.
              </p>
            </div>
          ) : (
            <>
              <div ref={stageRef} className="relative flex justify-center">
                <div className="relative w-fit max-w-full">
                  {evidenceMode === "image" && imageUrl ? (
                    <div
                      role="img"
                      aria-label="Locally redacted KFS scan"
                      className="block max-w-full bg-white"
                      style={{
                        width: "100%",
                        maxWidth: imageSize.width || undefined,
                        aspectRatio:
                          imageSize.width && imageSize.height
                            ? `${imageSize.width} / ${imageSize.height}`
                            : undefined,
                        backgroundImage: `url(${imageUrl})`,
                        backgroundSize: "100% 100%",
                        backgroundRepeat: "no-repeat",
                      }}
                    />
                  ) : (
                    <canvas ref={canvasRef} className="block max-w-full bg-white" />
                  )}
                  {box && (
                    <div
                      aria-hidden="true"
                      className="absolute border border-ink/40 bg-ink/[0.14]"
                      style={
                        target.boxSpace === "normalized"
                          ? {
                              left: `${box.x * 100}%`,
                              top: `${box.y * 100}%`,
                              width: `${box.width * 100}%`,
                              height: `${box.height * 100}%`,
                            }
                          : {
                              left: `${(box.x / pageSize.width) * 100}%`,
                              top: `${(box.y / pageSize.height) * 100}%`,
                              width: `${(box.width / pageSize.width) * 100}%`,
                              height: `${(box.height / pageSize.height) * 100}%`,
                            }
                      }
                    />
                  )}
                  {loading && <div className="absolute inset-0 bg-white/70" aria-hidden="true" />}
                </div>
              </div>
              {error && (
                <p
                  role="alert"
                  className="mt-3 rounded-[12px] bg-shock-tint px-4 py-3 text-[12px] text-danger"
                >
                  {error}
                </p>
              )}
              {!error && !loading && !box && (
                <p className="mt-3 text-[12px] text-muted-ink">
                  The exact clause could not be located in this PDF. Check the cited text in the
                  document.
                </p>
              )}
            </>
          )}
        </div>

        {citation && (
          <footer className="border-t border-hairline px-5 py-3 text-[11px] leading-relaxed text-muted-ink">
            {citation.authority} · {citation.paragraph} ·{" "}
            <a
              href={citation.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center underline underline-offset-4"
            >
              Official source
            </a>
          </footer>
        )}
      </motion.section>
    </motion.div>
  );
}
