"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buildAuditReportText, type AuditReportInput } from "@/lib/audit-report";
import { iconSwapMotion } from "@/lib/motion-presets";

function downloadTextFile(filename: string, text: string): void {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function ReportCard({ input }: { input: AuditReportInput }) {
  const [status, setStatus] = React.useState("");
  const [saved, setSaved] = React.useState(false);
  const reduceMotion = useReducedMotion();
  const text = React.useMemo(() => {
    try {
      return buildAuditReportText(input);
    } catch {
      return null;
    }
  }, [input]);

  const download = () => {
    if (!text) {
      setStatus("The summary could not be prepared on this device.");
      setSaved(false);
      return;
    }
    try {
      downloadTextFile("arthacheck-audit-summary.txt", text);
      setStatus("Download started — check your downloads folder. The file carries no take-home pay, identifiers or raw documents.");
      setSaved(true);
    } catch {
      setStatus("The download could not be started on this device.");
      setSaved(false);
    }
  };

  return (
    <section
      aria-labelledby="report-heading"
      data-testid="report-card"
      className="surface-card scroll-mt-24 p-5 sm:p-7"
    >
      <p className="eyebrow">Take it with you</p>
      <h2
        id="report-heading"
        className="mt-1 font-serif text-[26px] leading-[1.1] text-ink sm:text-[30px]"
      >
        Download your audit summary
      </h2>
      <p className="mt-1 text-[13px] leading-relaxed text-muted-ink">
        Verified figures, True APR, fee breakdown, findings with evidence and lender questions.
        Generated on this device with no extra network calls — no take-home pay, identifiers or raw
        documents included.
      </p>

      <div className="mt-5 flex flex-wrap gap-3">
        <Button
          type="button"
          onClick={download}
          data-testid="download-report"
          className="min-h-12 rounded-[14px] bg-ink px-5 text-[13px] text-on-ink hover:bg-ink-hover"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={saved ? "saved" : "download"}
              {...iconSwapMotion(reduceMotion)}
              className="flex items-center"
              aria-hidden="true"
            >
              {saved ? <Check className="size-4" /> : <Download className="size-4" />}
            </motion.span>
          </AnimatePresence>
          {saved ? "Started — check your downloads" : "Download .txt summary"}
        </Button>
      </div>
      <p aria-live="polite" className="mt-2 text-[12px] text-muted-ink">
        {status || "Plain text — opens anywhere, forwards over WhatsApp."}
      </p>
    </section>
  );
}
