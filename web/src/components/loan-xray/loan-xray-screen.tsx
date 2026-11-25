"use client";

import * as React from "react";
import { AnimatePresence } from "motion/react";
import { PrivacyPill } from "./privacy-pill";
import { ScanOfferTab } from "./scan-offer-tab";
import { ManualForm, EMPTY_MANUAL_VALUES, SAMPLE_MANUAL_VALUES, type ManualValues } from "./manual-form";
import { KfsDiffPanel } from "./kfs-diff-panel";
import { SegmentedTabs, SegmentedPanel } from "./segmented-tabs";
import { Logomark } from "./logomark";
import { AprPanel } from "./apr-panel";
import { MobileResultBar, useOutOfView } from "./mobile-result-bar";
import { ReceiptCard } from "@/components/loan-truth/receipt-card";
import { RbiAuditPanel } from "./rbi-audit-panel";
import { ClauseViewer } from "./clause-viewer";
import { calculateReceipt, type ReceiptInputs } from "@/lib/receipt";
import { canCalculateLoan, enteredField } from "@/lib/values";
import { auditKfsText, type AuditFlag, type KfsAudit } from "@/lib/rbi-audit";
import { SAMPLE_KFS_EMI, SAMPLE_KFS_PRINCIPAL } from "@/lib/sample-kfs";
import { auditBudgetHref } from "@/lib/routes";

type View = "entry" | "receipt" | "diff" | "audit";
type EntryTab = "scan" | "manual";

function extractFigure(text: string, pattern: RegExp): number | null {
  const match = pattern.exec(text);
  if (!match) return null;
  const value = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(value) && value > 0 ? value : null;
}

const EMI_PATTERN = /(?:EMI|equated monthly instal(?:l)?ment)[^\d]{0,16}(?:Rs\.?|₹)?\s*([\d,]+)/i;
const PRINCIPAL_PATTERN = /(?:sanctioned amount|loan amount)[^\d]{0,16}(?:Rs\.?|₹)?\s*([\d,]+)/i;

export function LoanXRayScreen() {
  const [view, setView] = React.useState<View>("entry");
  const [tab, setTab] = React.useState<EntryTab>("scan");
  const [values, setValues] = React.useState<ManualValues>(EMPTY_MANUAL_VALUES);
  const [sampleLoaded, setSampleLoaded] = React.useState(false);
  const [scrubbedOnce, setScrubbedOnce] = React.useState(false);
  const [audit, setAudit] = React.useState<KfsAudit | null>(null);
  const [auditFile, setAuditFile] = React.useState<File | null>(null);
  const [auditEmi, setAuditEmi] = React.useState<number | null>(null);
  const [auditPrincipal, setAuditPrincipal] = React.useState<number | null>(null);
  const [selectedFlag, setSelectedFlag] = React.useState<AuditFlag | null>(null);
  const aprRef = React.useRef<HTMLDivElement>(null);

  const fields = React.useMemo(
    () => ({
      principal: enteredField(values.amount),
      emi: enteredField(values.emi),
      tenure: enteredField(values.tenure),
    }),
    [values.amount, values.emi, values.tenure],
  );
  const fieldsReady = canCalculateLoan(fields);

  const inputs: ReceiptInputs = React.useMemo(
    () => ({
      principal: values.amount ?? 0,
      emi: values.emi ?? 0,
      tenure: values.tenure ?? 0,
      deductions: values.deductions ?? 0,
    }),
    [values.amount, values.emi, values.tenure, values.deductions],
  );

  const result = React.useMemo(
    () => (fieldsReady ? calculateReceipt(inputs) : null),
    [fieldsReady, inputs],
  );
  const resultValid = Boolean(fieldsReady && result && result.trueApr !== null);
  const mobileBarOutOfView = useOutOfView(
    aprRef,
    view === "entry" && tab === "manual" && resultValid,
  );

  React.useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [view]);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("edit") !== "1") return;
    const emi = Number(params.get("emi") ?? NaN);
    const principal = Number(params.get("principal") ?? NaN);
    const tenure = Number(params.get("tenure") ?? NaN);
    const deductions = Number(params.get("deductions") ?? NaN);
    const frame = window.requestAnimationFrame(() => {
      setValues((current) => ({
        ...current,
        amount: Number.isFinite(principal) && principal > 0 ? principal : current.amount,
        emi: Number.isFinite(emi) && emi > 0 ? emi : current.emi,
        tenure: Number.isFinite(tenure) && tenure > 0 ? tenure : current.tenure,
        deductions:
          Number.isFinite(deductions) && deductions >= 0 ? deductions : current.deductions,
      }));
      setTab("manual");
      setView("entry");
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const handleFieldChange = (key: keyof ManualValues, value: number | null) => {
    setValues((current) => ({ ...current, [key]: value }));
  };

  const handleTrySample = () => {
    setValues(SAMPLE_MANUAL_VALUES);
    setSampleLoaded(true);
    setTab("manual");
    setView("entry");
    window.scrollTo({ top: 0, behavior: "auto" });
  };

  const handleClearSample = () => {
    setValues(EMPTY_MANUAL_VALUES);
    setSampleLoaded(false);
  };

  const openReceipt = () => setView("receipt");
  const openDiff = () => setView("diff");
  const closeDiff = () => setView("entry");
  const editLoan = () => {
    setTab("manual");
    setView("entry");
  };

  const handleAudit = (text: string, sourceLabel: string, file: File | null) => {
    const emi = values.emi ?? extractFigure(text, EMI_PATTERN) ?? SAMPLE_KFS_EMI;
    const principal =
      values.amount ?? extractFigure(text, PRINCIPAL_PATTERN) ?? SAMPLE_KFS_PRINCIPAL;
    if (sourceLabel.startsWith("Sample KFS")) {
      setValues(SAMPLE_MANUAL_VALUES);
      setSampleLoaded(true);
    }
    setAudit(
      auditKfsText(text, {
        principal,
        emi,
        sourceLabel,
      }),
    );
    setAuditFile(file);
    setAuditEmi(emi);
    setAuditPrincipal(principal);
    setSelectedFlag(null);
    setView("audit");
  };

  const goBudget = () => {
    window.location.assign(
      auditBudgetHref(auditEmi ?? 0, auditPrincipal ?? 0, result?.trueApr ?? null, {
        tenure: values.tenure,
        deductions: values.deductions,
        findings: audit?.flags.map((flag) => ({
          family: flag.family,
          status: flag.status,
        })),
        insurancePremium:
          audit?.flags.find((flag) => flag.family === "bundled_insurance")?.rupeeImpact ?? null,
      }),
    );
  };

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="bg-canvas">
        <div className="flex h-16 items-center justify-between gap-3 px-4 sm:h-[72px] sm:px-12">
          <div className="flex min-w-0 items-center gap-2.5">
            <Logomark className="size-[26px] shrink-0" />
            <span className="truncate text-[16px] font-semibold tracking-[-0.01em] text-ink">
              ArthaCheck
            </span>
          </div>
          <PrivacyPill active={scrubbedOnce} />
        </div>
      </header>

      {view === "entry" && (
        <main className="px-4 pt-5 pb-28 sm:px-12 sm:pt-6 xl:pb-12">
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px] xl:items-start xl:gap-10">
            <div className="min-w-0 sm:pt-2">
              <header className="max-w-[760px]">
                <p className="eyebrow">Loan X-Ray</p>
                <h1 className="display-heading mt-1 font-serif text-[44px] leading-[1.02] text-ink sm:text-[56px]">
                  What this loan
                  <br />
                  really costs you.
                </h1>
                <p className="mt-2.5 max-w-[560px] text-[16px] leading-[1.5] text-muted-ink">
                  {tab === "scan"
                    ? "Drop the offer or paste the message. Nothing leaves this device."
                    : "Three numbers from the offer are enough to begin."}
                </p>
              </header>

              <div className="mt-7">
                <SegmentedTabs value={tab} onChange={setTab}>
                  <SegmentedPanel value="scan" current={tab} id="panel-scan">
                    <ScanOfferTab
                      onOpenDiff={openDiff}
                      onTrySample={handleTrySample}
                      onScrubStateChange={setScrubbedOnce}
                      onAudit={handleAudit}
                    />
                  </SegmentedPanel>
                  <SegmentedPanel value="manual" current={tab} id="panel-manual">
                    <ManualForm
                      values={values}
                      onChange={handleFieldChange}
                      onClearSample={handleClearSample}
                      sampleLoaded={sampleLoaded}
                    />
                  </SegmentedPanel>
                </SegmentedTabs>
              </div>
            </div>

            <div ref={aprRef} className="min-w-0 xl:mt-2">
              <AprPanel
                result={result}
                fieldsReady={fieldsReady}
                inputs={inputs}
                advertisedRate={values.advertisedRate}
                onOpenReceipt={openReceipt}
              />
            </div>
          </div>

          <section aria-labelledby="how-it-works" className="mt-12 border-t border-hairline pt-6">
            <h2 id="how-it-works" className="eyebrow">
              How it works
            </h2>
            <ol className="mt-3 grid gap-2 text-[13px] leading-relaxed text-muted-ink sm:grid-cols-3 sm:gap-6">
              <li>
                <span className="font-medium text-ink">1.</span> Enter the loan figures or scan the
                offer.
              </li>
              <li>
                <span className="font-medium text-ink">2.</span> See the true cost on the cash you
                actually receive.
              </li>
              <li>
                <span className="font-medium text-ink">3.</span> Check whether the monthly EMI fits
                your budget.
              </li>
            </ol>
          </section>

          {mobileBarOutOfView && (
            <MobileResultBar result={result} onTap={openReceipt} />
          )}
        </main>
      )}

      {view === "receipt" && (
        <main className="px-4 pt-2 pb-28 sm:px-12 sm:pt-6 xl:pb-12">
          <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_420px] xl:items-start xl:gap-10">
            <div className="order-2 min-w-0 xl:order-1">
              <ReceiptCard
                inputs={inputs}
                result={result}
                fieldsReady={fieldsReady}
                onEdit={editLoan}
              />
            </div>
            <div className="order-1 min-w-0 xl:order-2">
              <AprPanel
                result={result}
                fieldsReady={fieldsReady}
                inputs={inputs}
                advertisedRate={values.advertisedRate}
                variant="receipt"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => (audit ? setView("audit") : (setTab("scan"), setView("entry")))}
            className="mt-6 inline-flex min-h-12 items-center rounded-[12px] border border-hairline bg-surface px-4 text-[13px] font-medium text-ink transition-colors hover:bg-sandbox focus-visible:outline-none"
          >
            {audit ? "See RBI red flags" : "Run the RBI red-flag audit"}
          </button>

          <div
            className="fixed inset-x-0 bottom-0 z-20 border-t border-hairline bg-[rgba(245,244,240,0.92)] px-4 pt-4 backdrop-blur-sm xl:hidden"
            style={{ paddingBottom: "max(28px, env(safe-area-inset-bottom))" }}
          >
            <button
              type="button"
              onClick={editLoan}
              className="flex h-[52px] w-full items-center justify-center rounded-[14px] bg-ink text-[15px] font-medium text-light transition-colors hover:bg-[#24221C] focus-visible:outline-none"
            >
              Edit loan
            </button>
          </div>
        </main>
      )}

      {view === "diff" && (
        <main className="px-4 pt-5 pb-12 sm:px-12 sm:pt-6">
          <KfsDiffPanel onClose={closeDiff} />
        </main>
      )}

      {view === "audit" && audit && (
        <main className="px-4 pt-5 sm:px-12 sm:pt-6">
          <RbiAuditPanel
            audit={audit}
            emi={auditEmi}
            onBack={() => setView(fieldsReady ? "receipt" : "entry")}
            onOpenCitation={setSelectedFlag}
            onBudget={goBudget}
          />
          <AnimatePresence>
            {selectedFlag && (
              <ClauseViewer
                flag={selectedFlag}
                file={auditFile}
                onClose={() => setSelectedFlag(null)}
              />
            )}
          </AnimatePresence>
        </main>
      )}
    </div>
  );
}
