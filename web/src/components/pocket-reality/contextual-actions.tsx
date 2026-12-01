"use client";

import * as React from "react";
import { buildShareData } from "@/lib/actions";
import { calculateLoan } from "@/lib/math";
import { toLoanResult } from "@/lib/m8-adapters";
import { buildLenderQuestions, type LenderQuestionFinding, type NegotiationInput } from "@/lib/negotiation";
import { shouldShowGovtMatcher } from "@/lib/schemes";
import type { BackendLoanResult, ExtractedFields, SemanticFlag } from "@/lib/m8-types";
import type { SurvivalResult } from "@/lib/survival";
import { FamilyVerdictCard } from "./family-verdict-card";
import { GovernmentCreditCard } from "./government-credit-card";
import { NegotiationCard } from "./negotiation-card";
import { ReportCard } from "./report-card";
import { SaveInsteadCard } from "./save-instead-card";

export interface ActionLoanContext {
  emi: number;
  principal: number | null;
  tenure: number | null;
  deductions: number | null;
  apr: number | null;
  insurancePremium: number | null;
  findings: LenderQuestionFinding[];
}

export function ContextualActions({
  context,
  result,
  loanResult,
  auditFields,
  auditFlags,
  sourceLabel,
}: {
  context: ActionLoanContext;
  result: SurvivalResult;
  loanResult: BackendLoanResult | null;
  auditFields: ExtractedFields | null;
  auditFlags: SemanticFlag[];
  sourceLabel: string;
}) {
  const loan = React.useMemo(() => {
    if (loanResult) return toLoanResult(loanResult);
    if (
      context.principal === null ||
      context.tenure === null ||
      context.deductions === null ||
      context.principal <= 0 ||
      context.tenure <= 0 ||
      context.emi <= 0
    ) {
      return null;
    }
    return calculateLoan({
      principal: context.principal,
      emi: context.emi,
      tenure: context.tenure,
      deductions: context.deductions,
    });
  }, [loanResult, context.principal, context.tenure, context.deductions, context.emi]);

  const shareData = React.useMemo(
    () =>
      buildShareData({
        netCash: loan?.netCash ?? null,
        totalInterestAndFees: loan?.totalInterestAndFees ?? null,
        foirZone: result.foirZone,
        shockBounceRisk: result.shockBounceRisk,
        incomeMissing: result.incomeMissing,
      }),
    [loan?.netCash, loan?.totalInterestAndFees, result.foirZone, result.shockBounceRisk, result.incomeMissing],
  );

  const negotiationInput = React.useMemo<NegotiationInput>(
    () => ({
      findings: context.findings,
      principal: context.principal,
      emi: context.emi,
      tenure: context.tenure,
      deductions: context.deductions,
      insurancePremium: context.insurancePremium,
    }),
    [
      context.findings,
      context.principal,
      context.emi,
      context.tenure,
      context.deductions,
      context.insurancePremium,
    ],
  );

  const questions = React.useMemo(() => buildLenderQuestions(negotiationInput), [negotiationInput]);

  const reportInput = React.useMemo(
    () => ({
      sourceLabel,
      generatedAt: new Date().toISOString(),
      fields: auditFields,
      fallbackFigures: {
        principal: context.principal,
        emi: context.emi,
        tenure: context.tenure,
        deductions: context.deductions,
      },
      apr: loanResult?.true_apr ?? loan?.trueApr ?? context.apr,
      netCash: loanResult?.net_cash ?? loan?.netCash ?? null,
      totalInterestAndFees: loanResult?.total_interest_and_fees ?? loan?.totalInterestAndFees ?? null,
      flags: auditFlags,
      questions,
    }),
    [sourceLabel, auditFields, auditFlags, questions, context, loanResult, loan],
  );

  // Slim jump index: one dominant message ("what next") with thumb-reachable
  // anchors. Links render only for modules actually mounted below, so no
  // dead anchors. Native anchor scroll; no JS animation to interrupt.
  const jumpLinks = [
    ...(questions.length > 0
      ? [{ href: "#negotiation-heading", label: "Message the lender" }]
      : []),
    ...(shouldShowGovtMatcher({ apr: context.apr, foirZone: result.foirZone })
      ? [{ href: "#govt-matcher-heading", label: "Compare schemes" }]
      : []),
    { href: "#family-verdict-heading", label: "Share the verdict" },
  ];

  return (
    <section aria-labelledby="contextual-actions-heading" className="mt-12 space-y-6">
      <header className="max-w-[760px]">
        <p className="eyebrow">Contextual exit options</p>
        <h2
          id="contextual-actions-heading"
          className="mt-1 font-serif text-[32px] leading-[1.06] text-ink sm:text-[40px]"
        >
          What you can do <em className="italic">next</em>
        </h2>
        <p className="mt-2 text-[14px] leading-relaxed text-muted-ink">
          These modules appear only when your loan figures, audit findings or stress test actually
          support them. Nothing here is an eligibility decision or an offer.
        </p>
        <nav aria-label="Next steps" className="mt-4 flex flex-wrap gap-2">
          {jumpLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="inline-flex min-h-12 items-center rounded-pill border border-hairline bg-surface px-4 text-[12px] font-medium text-ink transition-colors hover:bg-sandbox focus-visible:outline-none"
            >
              {link.label} ↓
            </a>
          ))}
        </nav>
      </header>

      <NegotiationCard input={negotiationInput} />
      <ReportCard input={reportInput} />
      <SaveInsteadCard principal={context.principal} emi={context.emi} />
      <GovernmentCreditCard
        apr={context.apr}
        foirZone={result.foirZone}
        principal={context.principal}
        tenure={context.tenure}
        totalInterestAndFees={loan?.totalInterestAndFees ?? null}
      />
      <FamilyVerdictCard data={shareData} />
    </section>
  );
}
