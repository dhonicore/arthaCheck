"use client";

import * as React from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { Upload, FileText, AlertCircle, Check, ShieldCheck } from "lucide-react";
import { Input } from "@/components/ui/input";
import { checkPopMotion, dropAnticipation, iconSwapMotion, pressMotion } from "@/lib/motion-presets";
import { Textarea } from "@/components/ui/textarea";
import { scrubPii } from "@/lib/pii-scrubber";
import { prepareAuditText } from "@/lib/audit-handoff";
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

/** Honest status copy for the real audit phase, including a cold-start hint. */
export function auditStatusText(
  phase: "idle" | "extracting" | "auditing",
  slow: boolean,
  scrubbed: boolean,
): string | null {
  if (phase === "extracting") return "Reading your document on this device…";
  if (phase === "auditing") {
    return slow
      ? "Starting the secure audit service… this can take a few seconds on a cold start."
      : "Checking the sanitized terms…";
  }
  return scrubbed ? "Redacted on this device — only sanitized text was sent." : null;
}

export type AuditHandler = (
  text: string,
  sourceLabel: string,
  file: File | null,
  sourceType: SourceType,
  redactedImageBase64?: string,
  ocrSpans?: OcrSpan[],
) => void;

/** Disclosure panel that stays mounted (preserving typed/pasted input) while
 *  animating open and closed. `inert` keeps closed content out of keyboard
 *  order; motion is instant under prefers-reduced-motion. */
export function IntentPanel({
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
      <div className="pt-4">{children}</div>
    </motion.div>
  );
}

function scrubStatusText(
  scrubbed: ReturnType<typeof scrubPii> | null,
  scrubSource: "file" | "paste" | null,
  uploadStatus: string | null,
  file: File | null,
  fileTextExtracted: boolean,
): string | null {
  if (uploadStatus) return uploadStatus;
  if (!scrubbed) return null;
  if (scrubSource === "file" && !fileTextExtracted) {
    return "Only the filename was checked on this device. The file contents have not been scanned or uploaded.";
  }
  if (scrubSource === "file" && fileTextExtracted) {
    return `Text was extracted and detected identifiers were redacted on this device — redaction, not guaranteed anonymization. ${scrubbed.scrubbed ? `Masked ${scrubbed.redactions.join(", ")} locally.` : "No identifier patterns were found."} Only sanitized text is sent for audit; the original stays here.`;
  }
  if (!scrubbed.scrubbed) {
    return "No PAN, Aadhaar, phone, email, name, address or account patterns were detected — that is redaction of known patterns, not guaranteed anonymization. Text stays on this device until audit; only the sanitized copy is sent.";
  }
  return `Masked ${scrubbed.redactions.join(", ")} on this device — detected patterns redacted, not guaranteed anonymization. Only the sanitized copy is sent for audit; raw text stays here. This check cannot catch every personal detail.`;
}

function ProcessingCard({
  phase,
  scrubbed,
  scrubSource,
  file,
  fileTextExtracted,
  submitLabel,
  processing,
  uploadStatus,
}: {
  phase: "idle" | "extracting" | "auditing";
  scrubbed: ReturnType<typeof scrubPii> | null;
  scrubSource: "file" | "paste" | null;
  file: File | null;
  fileTextExtracted: boolean;
  submitLabel: string | null;
  processing: boolean;
  uploadStatus: string | null;
}) {
  const reduceMotion = useReducedMotion();
  const quickTransition = { duration: reduceMotion ? 0 : 0.25 };
  const [slow, setSlow] = React.useState(false);

  React.useEffect(() => {
    if (phase !== "auditing") {
      // Reset asynchronously so the effect body does not cascade a render.
      const reset = window.setTimeout(() => setSlow(false), 0);
      return () => window.clearTimeout(reset);
    }
    const timer = window.setTimeout(() => setSlow(true), 4_000);
    return () => window.clearTimeout(timer);
  }, [phase]);

  const extracted = fileTextExtracted || Boolean(scrubbed);
  const redacted = Boolean(scrubbed);
  const stageState = (index: number): ProcessStageState => {
    if (phase === "auditing") return index < 2 ? "done" : "active";
    if (phase === "extracting") {
      if (index === 0) return extracted ? "done" : "active";
      if (index === 1) return redacted ? "done" : extracted ? "active" : "pending";
      return "pending";
    }
    return "pending";
  };

  const statusText = auditStatusText(phase, slow, Boolean(scrubbed));

  return (
    <AnimatePresence initial={false}>
      {(processing || (scrubbed && phase === "idle")) && (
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
          className="rounded-[12px] border border-hairline bg-surface p-4"
        >
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className={`size-2 shrink-0 rounded-full ${phase === "auditing" ? "bg-amber" : "bg-mint"} ${reduceMotion || phase === "idle" ? "" : "animate-pulse"}`}
            />
            <p className="min-w-0 flex-1 text-[14px] font-medium text-ink">{statusText}</p>
            {submitLabel && (
              <span className="min-w-0 max-w-[40%] truncate text-[12px] text-muted-ink">
                {submitLabel}
              </span>
            )}
          </div>
          <details className="group mt-3 border-t border-divider pt-3">
            <summary className="inline-flex min-h-11 cursor-pointer items-center text-[13px] font-medium text-ink underline decoration-underline underline-offset-4 hover:decoration-ink focus-visible:outline-none">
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
                {scrubStatusText(scrubbed, scrubSource, uploadStatus, file, fileTextExtracted)}{" "}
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
  );
}

/** Upload-a-document panel: local PDF/image read + regex redaction, then audit. */
export function UploadPanel({
  busy,
  onAudit,
  onScrubStateChange,
}: {
  busy?: boolean;
  onAudit: AuditHandler;
  onScrubStateChange?: (active: boolean) => void;
}) {
  const [isDragging, setIsDragging] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [scrubbed, setScrubbed] = React.useState<ReturnType<typeof scrubPii> | null>(null);
  const [fileTextExtracted, setFileTextExtracted] = React.useState(false);
  const [extracting, setExtracting] = React.useState(false);
  const [uploadStatus, setUploadStatus] = React.useState<string | null>(null);
  const [submitLabel, setSubmitLabel] = React.useState<string | null>(null);
  const submitLockRef = React.useRef(false);
  const reduceMotion = useReducedMotion();
  const quickTransition = { duration: reduceMotion ? 0 : 0.25 };
  const isBusy = Boolean(busy) || extracting;
  const processing = extracting || Boolean(busy);

  const phase: "idle" | "extracting" | "auditing" = extracting
    ? "extracting"
    : busy
      ? "auditing"
      : "idle";

  React.useEffect(() => {
    if (!busy) submitLockRef.current = false;
  }, [busy]);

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

    submitLockRef.current = true;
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
        const decision = prepareAuditText(text);
        if (!decision.safe) {
          throw new Error(
            "Some identifiers could not be redacted reliably. Nothing was sent. Enter the figures manually or paste a redacted copy.",
          );
        }
        setFile(selected);
        setScrubbed(decision.scrub);
        setFileTextExtracted(true);
        onScrubStateChange?.(true);
        setUploadStatus(
          "Text was extracted and redacted on this device. Only sanitized text is sent for audit; the original PDF stays here.",
        );
        setError(null);
        onAudit(decision.text, selected.name, selected, "digital_pdf_text");
        return;
      }

      const redacted = await redactImagePii(selected);
      const decision = prepareAuditText(redacted.text);
      if (!decision.safe) {
        throw new Error(
          "Some identifiers in this image could not be redacted reliably. Nothing was sent. Try a clearer image or enter the figures manually.",
        );
      }
      const encoded = await fileToBase64(redacted.file);
      setFile(redacted.file);
      setScrubbed({
        ...decision.scrub,
        scrubbed: true,
        redactions: redacted.redactions.length ? redacted.redactions : decision.scrub.redactions,
      });
      setFileTextExtracted(true);
      onScrubStateChange?.(true);
      setUploadStatus(
        "OCR and redaction ran on this device. Only the redacted image and sanitized text are sent for audit.",
      );
      setError(null);
      onAudit(
        decision.text,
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
      setFileTextExtracted(false);
      onScrubStateChange?.(false);
    } finally {
      setExtracting(false);
    }
  };

  return (
    <div className="space-y-3">
      <motion.div
        role="button"
        tabIndex={isBusy ? -1 : 0}
        aria-label="Upload your loan offer: KFS PDF, screenshot or photo"
        aria-describedby="upload-formats"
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
        className={`flex min-h-[148px] flex-col items-center gap-3 rounded-[12px] border border-dashed px-5 py-6 text-center outline-none focus-visible:border-ink focus-visible:ring-2 focus-visible:ring-ink/15 ${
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
          className="flex size-12 shrink-0 items-center justify-center rounded-[12px] bg-sandbox text-ink"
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
                <FileText className="size-5" aria-hidden="true" />
              ) : phase === "auditing" ? (
                <ShieldCheck className="size-5" aria-hidden="true" />
              ) : scrubbed ? (
                <Check className="size-5" aria-hidden="true" />
              ) : (
                <Upload className="size-5" aria-hidden="true" />
              )}
            </motion.span>
          </AnimatePresence>
        </motion.div>
        <div className="min-w-0 space-y-1">
          <p className="text-[15px] font-medium leading-snug text-ink">Drop your KFS, screenshot or photo</p>
          <p id="upload-formats" className="text-[12px] leading-relaxed text-muted-ink">
            PDF, PNG, JPG · up to 10 MB
          </p>
        </div>
        <span
          aria-hidden="true"
          className="inline-flex h-[48px] shrink-0 items-center justify-center rounded-[12px] bg-ink px-6 text-[15px] font-medium text-on-ink"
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

      <ProcessingCard
        phase={phase}
        scrubbed={scrubbed}
        scrubSource={scrubbed ? "file" : null}
        file={file}
        fileTextExtracted={fileTextExtracted}
        submitLabel={submitLabel}
        processing={processing}
        uploadStatus={uploadStatus}
      />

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
    </div>
  );
}

/** Paste-a-message panel: local regex redaction, then audit. */
export function PastePanel({
  busy,
  onAudit,
  onScrubStateChange,
}: {
  busy?: boolean;
  onAudit: AuditHandler;
  onScrubStateChange?: (active: boolean) => void;
}) {
  const [error, setError] = React.useState<string | null>(null);
  const [pasted, setPasted] = React.useState("");
  const [scrubbed, setScrubbed] = React.useState<ReturnType<typeof scrubPii> | null>(null);
  const submitLockRef = React.useRef(false);
  const reduceMotion = useReducedMotion();
  const quickTransition = { duration: reduceMotion ? 0 : 0.25 };
  const isBusy = Boolean(busy);
  const pastedReceived = !isBusy && pasted.trim().length > 0;

  React.useEffect(() => {
    if (!busy) submitLockRef.current = false;
  }, [busy]);

  const handlePasteChange = (value: string) => {
    if (isBusy) return;
    setPasted(value);
    setError(null);
    if (!value.trim()) {
      setScrubbed(null);
      onScrubStateChange?.(false);
    }
  };

  const handleAnalyzePitch = () => {
    if (isBusy || submitLockRef.current) return;
    setError(null);
    const decision = prepareAuditText(pasted);
    if (!decision.safe) {
      setScrubbed(null);
      onScrubStateChange?.(false);
      setError(
        decision.reason === "empty"
          ? "Paste a loan SMS or agent pitch before analyzing."
          : "Some identifiers could not be redacted reliably. Nothing was sent. Remove or mask them and try again, or type the three figures manually.",
      );
      submitLockRef.current = false;
      return;
    }
    submitLockRef.current = true;
    setScrubbed(decision.scrub);
    onScrubStateChange?.(true);
    onAudit(decision.text, "Pasted offer", null, "pasted_text");
  };

  return (
    <div className="space-y-3">
      <label htmlFor="offer-paste" className="block text-[13px] font-medium text-label">
        Paste the loan SMS or agent message
      </label>
      <div className="flex flex-col gap-3">
        <Textarea
          id="offer-paste"
          rows={3}
          value={pasted}
          onChange={(event) => handlePasteChange(event.target.value)}
          disabled={isBusy}
          placeholder='e.g. "₹1L pre-approved, ₹5,000 EMI for 24m"'
          className="min-h-[92px] w-full resize-none rounded-[12px] border-field-border bg-field px-4 py-3 text-[16px] text-ink shadow-[var(--shadow-input)] placeholder:text-placeholder focus-visible:border-ink focus-visible:ring-2 focus-visible:ring-ink/15 disabled:cursor-not-allowed disabled:opacity-60"
        />
        <motion.button
          type="button"
          data-testid="analyze-offer"
          onClick={handleAnalyzePitch}
          disabled={isBusy}
          {...pressMotion(reduceMotion)}
          className="inline-flex h-[48px] items-center justify-center rounded-[12px] bg-ink px-6 text-[15px] font-medium text-on-ink transition-colors hover:bg-ink-hover focus-visible:border-ink focus-visible:ring-2 focus-visible:ring-ink/15 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {busy ? "Analyzing…" : "Analyze offer"}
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
            className="text-[12px] leading-relaxed text-muted-ink"
          >
            Pasted offer received · {pasted.trim().length} characters — ready to analyze.
          </motion.p>
        )}
      </AnimatePresence>

      <ProcessingCard
        phase={busy ? "auditing" : "idle"}
        scrubbed={scrubbed}
        scrubSource={scrubbed ? "paste" : null}
        file={null}
        fileTextExtracted={false}
        submitLabel={scrubbed ? "Pasted offer" : null}
        processing={isBusy && scrubbed !== null}
        uploadStatus={null}
      />

      <AnimatePresence initial={false}>
        {error && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={quickTransition}
            role="alert"
            className="rounded-[12px] border border-danger-border bg-shock-tint px-4 py-3 text-[13px] leading-relaxed text-danger"
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
