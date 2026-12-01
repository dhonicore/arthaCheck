"use client";

import * as React from "react";
import { motion, AnimatePresence, LayoutGroup, useReducedMotion } from "motion/react";
import { Upload, FileText, AlertCircle, Check, Columns2, ShieldCheck, MessageCircle, Pencil } from "lucide-react";
import { Input } from "@/components/ui/input";
import { checkPopMotion, dropAnticipation, iconSwapMotion, pressMotion } from "@/lib/motion-presets";
import { Textarea } from "@/components/ui/textarea";
import { scrubPii } from "@/lib/pii-scrubber";
import { extractPdfText, warmPdfEngine } from "@/lib/pdf-text";
import { fileToBase64, redactImagePii, warmOcrEngine } from "@/lib/image-pii";
import type { OcrSpan, SourceType } from "@/lib/m8-types";

const CHECKLIST = [
  "Extract text locally",
  "Redact detected PII locally",
  "Audit sanitized terms",
] as const;

// Single lifecycle in genuine event order:
// 1. local text read (PDF extract / OCR / paste), 2. regex PII redaction,
// 3. sanitized audit request. Nothing is simulated: the card shows only the
// current genuine phase, derived from extraction + scrub + audit flags.

type ProcessStageState = "done" | "active" | "pending";
export type LandingAltPanel = "paste" | "manual" | null;

interface ScanOfferTabProps {
  busy?: boolean;
  altOpen: LandingAltPanel;
  onAltOpenChange: (panel: LandingAltPanel) => void;
  /** Manual entry form owned by the parent (values live outside this component). */
  manualForm: React.ReactNode;
  onOpenDiff: () => void;
  onTrySample: () => void;
  onScrubStateChange?: (active: boolean) => void;
  onAudit: (
    text: string,
    sourceLabel: string,
    file: File | null,
    sourceType: SourceType,
    redactedImageBase64?: string,
    ocrSpans?: OcrSpan[],
  ) => void;
}

/** Disclosure panel that stays mounted (preserving typed/pasted input) while
 *  animating open and closed. `inert` keeps closed content out of keyboard
 *  order; motion is instant under prefers-reduced-motion. */
function AltPanel({
  open,
  id,
  labelledBy,
  children,
}: {
  open: boolean;
  id: string;
  labelledBy: string;
  children: React.ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      id={id}
      role="region"
      aria-labelledby={labelledBy}
      initial={false}
      animate={open ? { height: "auto", opacity: 1 } : { height: 0, opacity: 0 }}
      transition={reduceMotion ? { duration: 0 } : { duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
      style={{ overflow: "hidden" }}
      inert={!open}
    >
      <div className="pt-3">{children}</div>
    </motion.div>
  );
}

export function ScanOfferTab({
  busy = false,
  altOpen,
  onAltOpenChange,
  manualForm,
  onOpenDiff,
  onTrySample,
  onScrubStateChange,
  onAudit,
}: ScanOfferTabProps) {
  const [isDragging, setIsDragging] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [pasted, setPasted] = React.useState("");
  const [scrubbed, setScrubbed] = React.useState<ReturnType<typeof scrubPii> | null>(null);
  const [scrubSource, setScrubSource] = React.useState<"file" | "paste" | null>(null);
  const [fileTextExtracted, setFileTextExtracted] = React.useState(false);
  const [extracting, setExtracting] = React.useState(false);
  const [uploadStatus, setUploadStatus] = React.useState<string | null>(null);
  // Display-only acknowledgement: the accepted file name or paste label, set
  // the moment an input passes validation; never gates logic.
  const [submitLabel, setSubmitLabel] = React.useState<string | null>(null);
  const submitLockRef = React.useRef(false);
  const reduceMotion = useReducedMotion();
  const quickTransition = { duration: reduceMotion ? 0 : 0.25 };
  const isBusy = Boolean(busy) || extracting;
  const processing = extracting || Boolean(busy);
  const pastedReceived = !isBusy && pasted.trim().length > 0;

  // Single coherent phase driven by genuine lifecycle, not timers.
  // Order is fixed: extract → redact → audit. Extraction is done when local
  // text exists (fileTextExtracted or pasted scrub); redaction is done only
  // when the regex scrub has actually run (scrubbed != null).
  const phase: "idle" | "extracting" | "auditing" = extracting
    ? "extracting"
    : busy
      ? "auditing"
      : "idle";
  const extracted = fileTextExtracted || Boolean(scrubbed) || pasted.trim().length > 0;
  const redacted = Boolean(scrubbed);

  const stageState = (index: number): ProcessStageState => {
    // 0 = local text extraction, 1 = PII redaction, 2 = sanitized audit.
    if (phase === "auditing") return index < 2 ? "done" : "active";
    if (phase === "extracting") {
      if (index === 0) return extracted ? "done" : "active";
      if (index === 1) return redacted ? "done" : extracted ? "active" : "pending";
      return "pending";
    }
    return "pending";
  };

  React.useEffect(() => {
    if (!busy) submitLockRef.current = false;
  }, [busy]);

  const submitScan = React.useCallback(
    (
      text: string,
      sourceLabel: string,
      auditFile: File | null,
      sourceType: SourceType,
      redactedImageBase64?: string,
      ocrSpans?: OcrSpan[],
    ) => {
      setError(null);
      setSubmitLabel(sourceLabel);
      onAudit(text, sourceLabel, auditFile, sourceType, redactedImageBase64, ocrSpans);
    },
    [onAudit],
  );

  const startScan = React.useCallback(
    (
      text: string,
      sourceLabel: string,
      auditFile: File | null,
      sourceType: SourceType,
      redactedImageBase64?: string,
      ocrSpans?: OcrSpan[],
    ) => {
      if (busy || submitLockRef.current) return;
      submitLockRef.current = true;
      submitScan(text, sourceLabel, auditFile, sourceType, redactedImageBase64, ocrSpans);
    },
    [busy, submitScan],
  );

  const handleFile = async (selected: File | undefined) => {
    setError(null);
    if (!selected) return;
    if (isBusy || submitLockRef.current) return;
    if (![selected.type, selected.name].some((s) => /pdf|image|png|jpe?g|webp/i.test(s))) {
      setError("Please upload a PDF or image file (KFS, WhatsApp screenshot, etc.).");
      return;
    }
    if (selected.size > 10 * 1024 * 1024) {
      setError("File size must be under 10 MB.");
      return;
    }

    // Lock synchronously so a second drop/click during extraction cannot start
    // a parallel read of the same offer.
    submitLockRef.current = true;
    setPasted("");
    setUploadStatus(null);
    setSubmitLabel(selected.name);
    setExtracting(true);
    try {
      const isPdf = /pdf/i.test(selected.type) || /\.pdf$/i.test(selected.name);
      if (isPdf) {
        const text = await extractPdfText(selected);
        if (!text.trim()) {
          throw new Error("This PDF has no selectable text. Use a digital KFS for clause citations.");
        }
        const checked = scrubPii(text);
        setFile(selected);
        setScrubbed(checked);
        setScrubSource("file");
        setFileTextExtracted(true);
        onScrubStateChange?.(true);
        setUploadStatus(
          "Text was extracted and redacted on this device. Only sanitized text is sent for audit; the original PDF stays here.",
        );
        submitScan(checked.text, selected.name, selected, "digital_pdf_text");
        return;
      }

      // Images are OCR'd and redacted locally. No raw image leaves this device.
      const redacted = await redactImagePii(selected);
      const encoded = await fileToBase64(redacted.file);
      setFile(redacted.file);
      setScrubbed({ text: redacted.text, scrubbed: true, redactions: redacted.redactions });
      setScrubSource("file");
      setFileTextExtracted(true);
      onScrubStateChange?.(true);
      setUploadStatus(
        "OCR and redaction ran on this device. Only the redacted image and sanitized text are sent for audit.",
      );
      submitScan(
        redacted.text,
        selected.name,
        redacted.file,
        "redacted_image",
        encoded,
        redacted.spans,
      );
    } catch (cause) {
      submitLockRef.current = false;
      setSubmitLabel(null);
      setError(
        cause instanceof Error
          ? cause.message
          : "This document could not be read safely on this device.",
      );
      setFile(null);
      setScrubbed(null);
      setScrubSource(null);
      setFileTextExtracted(false);
      onScrubStateChange?.(false);
    } finally {
      setExtracting(false);
    }
  };

  const handlePasteChange = (value: string) => {
    if (isBusy) return;
    setPasted(value);
    setError(null);
    if (!value.trim() && !file) {
      setScrubbed(null);
      setScrubSource(null);
      setFileTextExtracted(false);
      onScrubStateChange?.(false);
    }
  };

  const handleAnalyzePitch = () => {
    if (isBusy || submitLockRef.current) return;
    setError(null);
    if (!pasted.trim()) {
      setError("Paste a loan SMS or agent pitch before analyzing.");
      return;
    }
    const checked = scrubPii(pasted);
    setScrubbed(checked);
    setScrubSource("paste");
    setFile(null);
    setFileTextExtracted(false);
    onScrubStateChange?.(true);
    startScan(checked.text, "Pasted offer", null, "pasted_text");
  };

  const toggleAlt = (panel: Exclude<LandingAltPanel, null>) =>
    onAltOpenChange(altOpen === panel ? null : panel);

  const renderScrubStatus = (result: ReturnType<typeof scrubPii>, source: "file" | "paste" | null) => {
    if (uploadStatus) return uploadStatus;
    if (source === "file" && !fileTextExtracted) {
      return "Only the filename was checked on this device. The file contents have not been scanned or uploaded.";
    }
    if (source === "file" && fileTextExtracted) {
      return `Text was extracted and detected PII was redacted on this device — redaction, not guaranteed anonymization. ${result.scrubbed ? `Masked ${result.redactions.join(", ")} locally.` : "No PII patterns were found."} Only sanitized text is sent for audit; the original stays here.`;
    }
    if (!result.scrubbed) {
      return "No PAN, Aadhaar, phone or account-number patterns were detected — that is redaction of known patterns, not guaranteed anonymization. Text stays on this device until audit; only the sanitized copy is sent.";
    }
    return `Masked ${result.redactions.join(", ")} on this device — detected patterns redacted, not guaranteed anonymization. Only the sanitized copy is sent for audit; raw text stays here. This check cannot catch every personal detail.`;
  };

  const statusText =
    phase === "extracting"
      ? "Reading your document on this device…"
      : phase === "auditing"
        ? "Checking the sanitized terms…"
        : scrubbed
          ? "Redacted on this device — only sanitized text was sent."
          : null;

  return (
    <motion.div
      data-testid="scan-offer"
      aria-busy={isBusy || undefined}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={quickTransition}
      className="surface-card space-y-5 p-5 sm:p-7"
    >
      <LayoutGroup id="scan-surface-morph">
      <motion.div
        role="button"
        tabIndex={isBusy ? -1 : 0}
        aria-label="Upload your loan offer: KFS PDF, screenshot or photo"
        aria-describedby="dropzone-formats"
        aria-disabled={isBusy || undefined}
        onPointerEnter={() => {
          warmPdfEngine();
          warmOcrEngine();
        }}
        onFocus={() => {
          warmPdfEngine();
          warmOcrEngine();
        }}
        onDragOver={(event) => {
          if (isBusy) return;
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          if (isBusy) return;
          event.preventDefault();
          setIsDragging(false);
          void handleFile(event.dataTransfer.files[0]);
        }}
        onClick={() => {
          if (isBusy) return;
          document.getElementById("offer-upload")?.click();
        }}
        onKeyDown={(event) => {
          if (isBusy) return;
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            document.getElementById("offer-upload")?.click();
          }
        }}
        {...dropAnticipation(reduceMotion, isDragging)}
        whileHover={reduceMotion ? undefined : { scale: 1.008 }}
        whileTap={reduceMotion ? undefined : { scale: 0.99 }}
        className={`flex min-h-[188px] flex-col items-center gap-4 rounded-[16px] border border-dashed px-5 py-8 text-center outline-none focus-visible:border-ink focus-visible:ring-2 focus-visible:ring-ink/15 sm:gap-5 sm:px-7 ${
          isBusy
            ? "cursor-not-allowed border-border-strong bg-field opacity-60"
            : isDragging
              ? "cursor-pointer border-ink bg-sandbox shadow-card"
              : "cursor-pointer border-border-strong bg-field hover:border-border-hover hover:bg-field-hover"
        }`}
      >
        <motion.div
          animate={reduceMotion ? {} : { y: isDragging ? -2 : 0, scale: isDragging ? 1.08 : 1 }}
          transition={quickTransition}
          className="flex size-14 shrink-0 items-center justify-center rounded-[16px] bg-sandbox text-ink"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={
                phase === "extracting"
                  ? "reading"
                  : phase === "auditing"
                    ? "auditing"
                    : scrubbed
                      ? "done"
                      : "idle"
              }
              {...(scrubbed && phase === "idle" && !reduceMotion
                ? checkPopMotion(reduceMotion)
                : iconSwapMotion(reduceMotion))}
              className="flex items-center justify-center"
            >
              {phase === "extracting" ? (
                <FileText className="size-6" aria-hidden="true" />
              ) : phase === "auditing" ? (
                <ShieldCheck className="size-6" aria-hidden="true" />
              ) : scrubbed ? (
                <Check className="size-6" aria-hidden="true" />
              ) : (
                <Upload className="size-6" aria-hidden="true" />
              )}
            </motion.span>
          </AnimatePresence>
        </motion.div>
        <div className="min-w-0 max-w-[420px] space-y-1.5">
          <p className="text-[20px] font-medium leading-snug text-ink sm:text-[22px]">
            Upload your loan offer
          </p>
          <p id="dropzone-formats" className="text-[12px] leading-relaxed text-muted-ink">
            KFS PDF, screenshot or photo · up to 10 MB
          </p>
        </div>
        <span
          aria-hidden="true"
          className="inline-flex h-[52px] shrink-0 items-center justify-center rounded-[14px] bg-ink px-7 text-[15px] font-medium text-on-ink"
        >
          {extracting ? "Reading document…" : busy ? "Analyzing…" : "Choose document"}
        </span>
        <Input
          id="offer-upload"
          type="file"
          accept=".pdf,image/*"
          className="hidden"
          disabled={isBusy}
          onChange={(event) => void handleFile(event.target.files?.[0])}
        />
      </motion.div>

      {/* Single genuine processing indicator. Detail stays one disclosure
          away; nothing is simulated and phases follow the real lifecycle. */}
      <AnimatePresence initial={false}>
        {(processing || (scrubbed && !isBusy)) && (
          <motion.div
            key="scan-processing"
            data-testid="scan-processing-status"
            role="status"
            aria-live="polite"
            layout={!reduceMotion}
            style={{ transformOrigin: "top center" }}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={quickTransition}
            className="rounded-[16px] border border-hairline bg-surface p-4 sm:p-5"
          >
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className={`size-2 shrink-0 rounded-full ${phase === "auditing" ? "bg-amber" : "bg-mint"} ${reduceMotion || phase === "idle" ? "" : "animate-pulse"}`}
              />
              <p className="min-w-0 flex-1 text-[14px] font-medium text-ink">
                {statusText}
              </p>
              {submitLabel && (
                <span className="min-w-0 max-w-[40%] truncate text-[12px] text-muted-ink">
                  {submitLabel}
                </span>
              )}
            </div>
            {processing && (
              <div
                aria-hidden="true"
                className="mt-3 h-1 overflow-hidden rounded-full bg-sandbox"
              >
                {reduceMotion ? (
                  <div className="h-full w-1/3 rounded-full bg-ink/20" />
                ) : (
                  <motion.div
                    className="h-full w-1/3 rounded-full bg-ink/20"
                    animate={{ x: ["-100%", "300%"] }}
                    transition={{ duration: 1.1, repeat: Infinity, ease: "linear" }}
                  />
                )}
              </div>
            )}
            <details className="group mt-3 border-t border-divider pt-3">
              <summary className="inline-flex min-h-12 cursor-pointer items-center text-[13px] font-medium text-ink underline decoration-underline underline-offset-4 hover:decoration-ink focus-visible:outline-none">
                What happens to your document
              </summary>
              <ol className="mt-2 space-y-2">
                {CHECKLIST.map((stage, index) => {
                  const state = processing
                    ? stageState(index)
                    : index === 0 && scrubbed
                      ? "done"
                      : "pending";
                  return (
                    <li
                      key={stage}
                      data-testid={`scan-stage-${index}`}
                      data-state={state}
                      className={`flex items-center gap-2.5 text-[13px] ${
                        state === "done"
                          ? "font-medium text-ink"
                          : state === "active"
                            ? "text-ink"
                            : "text-muted-ink"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] ${
                          state === "done"
                            ? "bg-mint text-light-ink"
                            : state === "active"
                              ? "bg-amber text-light-ink"
                              : "border border-border-strong bg-surface text-muted-ink"
                        }`}
                      >
                        {state === "done" ? (
                          <Check className="size-3" aria-hidden="true" />
                        ) : state === "active" ? (
                          <span
                            className={`size-1.5 rounded-full bg-light-ink ${reduceMotion ? "" : "animate-pulse"}`}
                          />
                        ) : (
                          index + 1
                        )}
                      </span>
                      <span className="min-w-0 flex-1">{stage}</span>
                      {state === "active" && (
                        <span className="shrink-0 rounded-pill border border-hairline bg-sandbox px-2 py-0.5 text-[10px] font-medium tracking-[0.06em] text-muted-ink uppercase">
                          In progress
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
              {scrubbed && (
                <p className="mt-3 text-[12px] leading-relaxed text-muted-ink">
                  {renderScrubStatus(scrubbed, scrubSource)}{" "}
                  {processing
                    ? "Steps follow the real read and audit — nothing is simulated."
                    : "Only the sanitized copy is eligible for audit."}
                </p>
              )}
              {file && (
                <div className="mt-3 flex flex-wrap items-center gap-2.5 border-t border-divider pt-3">
                  <FileText className="size-4 shrink-0 text-muted-ink" aria-hidden="true" />
                  <span className="break-all text-[13px] font-medium text-ink">{file.name}</span>
                  <span className="rounded-pill border border-hairline bg-surface px-2.5 py-0.5 text-[10.5px] font-medium tracking-[0.08em] text-muted-ink uppercase">
                    {fileTextExtracted ? "Text checked locally" : "Filename checked"}
                  </span>
                </div>
              )}
            </details>
          </motion.div>
        )}
      </AnimatePresence>
      </LayoutGroup>

      <AnimatePresence initial={false}>
        {error && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={quickTransition}
            role="alert"
            className="flex items-start gap-2 rounded-[12px] border border-danger-border bg-shock-tint px-4 py-3 text-[13px] leading-relaxed text-danger"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {error}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Secondary paths: revealed on selection, never competing with upload. */}
      <div className="grid gap-2 border-t border-hairline pt-4 sm:grid-cols-2" role="group" aria-label="Other ways to start">
        <motion.button
          type="button"
          id="alt-paste-trigger"
          aria-expanded={altOpen === "paste"}
          aria-controls="alt-paste-panel"
          onClick={() => toggleAlt("paste")}
          disabled={isBusy}
          {...pressMotion(reduceMotion)}
          className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-[14px] border px-4 text-[14px] font-medium transition-colors focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45 ${
            altOpen === "paste"
              ? "border-ink bg-ink text-on-ink"
              : "border-hairline bg-surface text-ink hover:bg-sandbox"
          }`}
        >
          <MessageCircle className="size-4 shrink-0" aria-hidden="true" />
          Paste a message
        </motion.button>
        <motion.button
          type="button"
          id="alt-manual-trigger"
          aria-expanded={altOpen === "manual"}
          aria-controls="alt-manual-panel"
          onClick={() => toggleAlt("manual")}
          disabled={isBusy}
          {...pressMotion(reduceMotion)}
          className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-[14px] border px-4 text-[14px] font-medium transition-colors focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45 ${
            altOpen === "manual"
              ? "border-ink bg-ink text-on-ink"
              : "border-hairline bg-surface text-ink hover:bg-sandbox"
          }`}
        >
          <Pencil className="size-4 shrink-0" aria-hidden="true" />
          Enter manually
        </motion.button>
      </div>

      <AltPanel open={altOpen === "paste"} id="alt-paste-panel" labelledBy="alt-paste-trigger">
        <label htmlFor="offer-paste" className="block text-[13px] font-medium text-label">
          Paste the loan SMS or agent message
        </label>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-start">
          <Textarea
            id="offer-paste"
            rows={3}
            value={pasted}
            onChange={(event) => handlePasteChange(event.target.value)}
            disabled={isBusy}
            placeholder='e.g. "₹1L pre-approved, ₹5,000 EMI for 24m"'
            className="min-h-[92px] flex-1 resize-none rounded-[12px] border-field-border bg-field px-4 py-3 text-[16px] text-ink shadow-[var(--shadow-input)] placeholder:text-placeholder focus-visible:border-ink focus-visible:ring-2 focus-visible:ring-ink/15 disabled:cursor-not-allowed disabled:opacity-60 md:text-[16px]"
          />
          <motion.button
            type="button"
            data-testid="analyze-offer"
            onClick={handleAnalyzePitch}
            disabled={isBusy}
            {...pressMotion(reduceMotion)}
            className="inline-flex h-[52px] items-center justify-center rounded-[14px] bg-ink px-6 text-[15px] font-medium text-on-ink transition-colors hover:bg-ink-hover focus-visible:border-ink focus-visible:ring-2 focus-visible:ring-ink/15 disabled:cursor-not-allowed disabled:opacity-45 sm:shrink-0"
          >
            {busy ? "Analyzing…" : extracting ? "Reading document…" : "Analyze offer"}
          </motion.button>
        </div>
        <AnimatePresence initial={false}>
          {pastedReceived && (
            <motion.p
              key="paste-received"
              data-testid="paste-received"
              role="status"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={quickTransition}
              className="mt-2 text-[12px] leading-relaxed text-muted-ink"
            >
              Pasted offer received · {pasted.trim().length} characters — ready to
              analyze.
            </motion.p>
          )}
        </AnimatePresence>
      </AltPanel>

      <AltPanel open={altOpen === "manual"} id="alt-manual-panel" labelledBy="alt-manual-trigger">
        {manualForm}
      </AltPanel>

      <div className="flex flex-col gap-1 border-t border-hairline pt-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onTrySample}
          disabled={isBusy}
          className="inline-flex min-h-12 items-center self-start rounded-[10px] px-2 text-left text-[13px] font-medium text-ink underline decoration-underline underline-offset-4 transition-colors hover:decoration-ink focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45"
        >
          Try an example
        </button>
        <button
          type="button"
          onClick={onOpenDiff}
          className="inline-flex min-h-12 items-center gap-2 self-start text-left text-[13px] font-medium text-ink underline decoration-underline underline-offset-4 transition-colors hover:decoration-ink focus-visible:outline-none sm:self-auto"
        >
          <Columns2 className="size-4 shrink-0" aria-hidden="true" />
          <span>Compare two loans</span>
        </button>
      </div>

      <p className="border-t border-hairline pt-3 text-[12px] leading-relaxed text-muted-ink">
        {scrubbed
          ? "Redaction ran on this device — only the sanitized copy was sent. Typed numbers never leave this browser."
          : "Documents are read and redacted on this device. Only sanitized text is ever sent for analysis; typed numbers never leave this browser."}
      </p>
    </motion.div>
  );
}
