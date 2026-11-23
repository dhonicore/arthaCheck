"use client";

import * as React from "react";
import { motion, AnimatePresence } from "motion/react";
import { Upload, FileText, AlertCircle, Check, Columns2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { scrubPii } from "@/lib/pii-scrubber";

const CHECKLIST = [
  "Stripping PAN, Aadhaar & account numbers locally",
  "Extracting fee structure & APR schedule",
  "Auditing against RBI KFS borrower protections",
] as const;

interface ScanOfferTabProps {
  onOpenDiff: () => void;
  onScrubStateChange?: (active: boolean) => void;
}

export function ScanOfferTab({ onOpenDiff, onScrubStateChange }: ScanOfferTabProps) {
  const [isDragging, setIsDragging] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [pasted, setPasted] = React.useState("");
  const [scrubbed, setScrubbed] = React.useState<ReturnType<typeof scrubPii> | null>(null);
  const [scrubSource, setScrubSource] = React.useState<"file" | "paste" | null>(null);
  const [scanStep, setScanStep] = React.useState(0);

  const startLocalScrubCheck = React.useCallback(() => {
    setScanStep(0);
    // Only mark step 1 (local PII scrubbing) as completed in-browser;
    // steps 2 & 3 remain pending until verified document extraction runs.
    const timer = setTimeout(() => {
      setScanStep(1);
    }, 400);
    return () => clearTimeout(timer);
  }, []);

  const handleFile = (selected: File | undefined) => {
    setError(null);
    if (!selected) return;
    if (![selected.type, selected.name].some((s) => /pdf|image|png|jpe?g|webp/i.test(s))) {
      setError("Please upload a PDF or image file (KFS, WhatsApp screenshot, etc.).");
      return;
    }
    if (selected.size > 10 * 1024 * 1024) {
      setError("File size must be under 10 MB.");
      return;
    }
    setFile(selected);
    // Only the filename is checked here. File contents are not scanned in M2.
    setScrubbed(scrubPii(selected.name));
    setScrubSource("file");
    onScrubStateChange?.(false);
    setScanStep(0);
  };

  const handlePasteChange = (value: string) => {
    setPasted(value);
    setError(null);
    if (!value.trim() && !file) {
      setScrubbed(null);
      setScrubSource(null);
      setScanStep(0);
      onScrubStateChange?.(false);
    }
  };

  const handleAnalyzePitch = () => {
    setError(null);
    if (!pasted.trim()) {
      setError("Paste a loan SMS or agent pitch before analyzing.");
      return;
    }
    // scrubbed.text is the only sanitized payload eligible for any future
    // network call; the raw `pasted` value stays in this component's state.
    setScrubbed(scrubPii(pasted));
    setScrubSource("paste");
    onScrubStateChange?.(true);
    startLocalScrubCheck();
  };

  const renderScrubStatus = (
    result: ReturnType<typeof scrubPii>,
    source: "file" | "paste" | null
  ) => {
    if (source === "file") {
      return "Only the filename was checked locally. The file contents have not been scanned or uploaded, and no network request has been made.";
    }
    if (!result.scrubbed) {
      return "Local regex check found no PAN, Aadhaar, phone or account-number patterns in the pasted text. Your raw text stays on this device; other personal details may still be present.";
    }
    return `Local regex check masked ${result.redactions.join(", ")} in the pasted text on this device. Raw text stays here; only the masked text is eligible for any future extraction. This check cannot catch every personal detail.`;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-5"
    >
      <div
        role="button"
        tabIndex={0}
        aria-label="Drop KFS PDF, WhatsApp screenshot, or paste loan SMS"
        aria-describedby="dropzone-formats"
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          const dropped = event.dataTransfer.files[0];
          handleFile(dropped);
        }}
        onClick={() => document.getElementById("offer-upload")?.click()}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            document.getElementById("offer-upload")?.click();
          }
        }}
        className={`flex min-h-[172px] cursor-pointer flex-col items-start gap-4 rounded-card border-2 border-dashed px-5 py-7 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50 sm:flex-row sm:items-center sm:gap-5 sm:px-7 ${
          isDragging
            ? "border-action bg-action/5"
            : "border-action/40 bg-surface hover:border-action hover:bg-action/[0.02]"
        }`}
      >
        <div className="flex size-12 shrink-0 items-center justify-center rounded-input bg-action/5 text-action">
          <Upload className="size-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="text-base font-semibold leading-snug text-ink sm:text-lg">
            Drop KFS PDF, WhatsApp screenshot, or paste loan SMS.
          </p>
          <p id="dropzone-formats" className="text-xs text-muted-ink">PDF, PNG, JPG · up to 10 MB</p>
        </div>
        <span aria-hidden="true" className="hidden shrink-0 text-sm font-medium text-action sm:block">
          Choose file →
        </span>
        <Input
          id="offer-upload"
          type="file"
          accept=".pdf,image/*"
          className="hidden"
          onChange={(event) => handleFile(event.target.files?.[0])}
        />
      </div>

      <div className="space-y-2.5 border-t border-hairline pt-5">
        <label htmlFor="offer-paste" className="block text-[11px] font-semibold tracking-[0.14em] text-muted-ink uppercase">
          Or paste the agent pitch
        </label>
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
          <Textarea
            id="offer-paste"
            rows={2}
            value={pasted}
            onChange={(event) => handlePasteChange(event.target.value)}
            placeholder='e.g. "₹1L pre-approved, ₹5,000 EMI for 24m"'
            className="min-h-[68px] flex-1 resize-none rounded-input"
          />
          <Button
            type="button"
            onClick={handleAnalyzePitch}
            className="touch-target h-12 rounded-input px-5 sm:shrink-0"
          >
            Analyze Offer
          </Button>
        </div>
      </div>

      <div className="pt-1">
        <Button
          type="button"
          variant="link"
          onClick={onOpenDiff}
          className="touch-target h-12 w-full justify-start gap-2 px-0 text-sm font-medium text-action underline-offset-4 hover:underline sm:w-auto"
        >
          <Columns2 className="size-4 shrink-0" aria-hidden="true" />
          <span>+ Compare 2 offers side-by-side (KFS Diff)</span>
        </Button>
      </div>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            role="alert"
            className="flex items-start gap-2 rounded-input border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {error}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {scrubbed && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="space-y-4 rounded-input bg-sandbox p-4"
          >
            {file && (
              <div className="flex flex-wrap items-center gap-2.5">
                <FileText className="size-4 text-action shrink-0" />
                <span className="text-sm font-medium text-ink break-all">{file.name}</span>
                <Badge variant="secondary" className="rounded-pill text-xs">
                  {scrubSource === "file" ? "Filename checked" : "Text checked locally"}
                </Badge>
              </div>
            )}

            <div className="space-y-2.5">
              {CHECKLIST.map((step, index) => {
                const completed = scanStep > index;
                return (
                  <div
                    key={step}
                    className={`flex items-center gap-2.5 text-sm transition-colors ${
                      completed ? "font-medium text-ink" : "text-muted-ink"
                    }`}
                  >
                    <span
                      className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] ${
                        completed
                          ? "bg-safe text-white"
                          : "border border-hairline bg-surface text-muted-ink"
                      }`}
                    >
                      {completed ? <Check className="size-3" /> : index + 1}
                    </span>
                    <span>{step}</span>
                  </div>
                );
              })}
            </div>

            {(scanStep >= 1 || scrubSource === "file") && (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-xs leading-relaxed text-muted-ink"
              >
                {renderScrubStatus(scrubbed, scrubSource)}
              </motion.p>
            )}

            <p className="text-[11px] leading-relaxed text-muted-ink">
              M2 runs locally: no upload or extraction request is made.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
