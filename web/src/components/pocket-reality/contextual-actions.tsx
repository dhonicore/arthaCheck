"use client";

import * as React from "react";
import { buildShareData, monthsToSave, shouldShowSaveInstead } from "@/lib/actions";
import { calculateLoan } from "@/lib/math";
import { toLoanResult } from "@/lib/m8-adapters";
import { buildLenderQuestions, type LenderQuestionFinding, type NegotiationInput } from "@/lib/negotiation";
import { shouldShowGovtMatcher } from "@/lib/schemes";
import type { BackendLoanResult, ExtractedFields, SemanticFlag } from "@/lib/m8-types";
import type { SurvivalResult } from "@/lib/survival";
import { Disclosure } from "@/components/ui/disclosure";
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
  bare = false,
}: {
  context: ActionLoanContext;
  result: SurvivalResult;
  loanResult: BackendLoanResult | null;
  auditFields: ExtractedFields | null;
  auditFlags: SemanticFlag[];
  sourceLabel: string;
  /** When true, omit the section header (host disclosure provides context). */
  bare?: boolean;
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

  const govtVisible = shouldShowGovtMatcher({ apr: context.apr, foirZone: result.foirZone });
  const saveTarget =
    context.principal === null
      ? null
      : Math.max(0, context.principal - Math.max(0, context.deductions ?? 0));
  const saveInsteadVisible =
    shouldShowSaveInstead(saveTarget) && monthsToSave(saveTarget, context.emi) !== null;
  const talkVisible = questions.length > 0;
  const exploreVisible = govtVisible || saveInsteadVisible;

  // Each intention reveals its content on demand; the first relevant group
  // starts open so lender questions are never buried when they exist.
  const defaultGroup = talkVisible ? "talk" : exploreVisible ? "explore" : "share";

  return (
    <section aria-labelledby="contextual-actions-heading" className={bare ? "space-y-4" : "mt-8 space-y-4"}>
      {!bare && (
        <header className="max-w-[640px]">
          <p className="eyebrow">What should you do next</p>
          <h2
            id="contextual-actions-heading"
            className="mt-1 font-serif text-[30px] leading-[1.08] text-ink sm:text-[36px]"
          >
            Three ways <em className="italic">forward</em>
          </h2>
          <p className="mt-2 text-[14px] leading-relaxed text-muted-ink">
            Each opens only what fits your situation. Nothing here promises approval or an offer.
          </p>
        </header>
      )}
      {bare && <h2 id="contextual-actions-heading" className="sr-only">Next steps</h2>}

      {talkVisible && (
        <Disclosure
          id="next-talk"
          title="Talk to your lender"
          meta={`${questions.length} question${questions.length === 1 ? "" : "s"} to ask`}
          defaultOpen={defaultGroup === "talk"}
        >
          <NegotiationCard input={negotiationInput} />
        </Disclosure>
      )}

      {exploreVisible && (
        <Disclosure
          id="next-options"
          title="Explore other options"
          meta={
            govtVisible && saveInsteadVisible
              ? "Schemes and saving instead"
              : govtVisible
                ? "Government credit schemes"
                : "Saving instead of borrowing"
          }
          defaultOpen={defaultGroup === "explore"}
        >
          <div className="space-y-4">
            <GovernmentCreditCard
              apr={context.apr}
              foirZone={result.foirZone}
              principal={context.principal}
              tenure={context.tenure}
              totalInterestAndFees={loan?.totalInterestAndFees ?? null}
            />
            <SaveInsteadCard
              principal={context.principal}
              deductions={context.deductions}
              emi={context.emi}
            />
          </div>
        </Disclosure>
      )}

      <Disclosure
        id="next-share"
        title="Save or share"
        meta="Report, image and audio"
        defaultOpen={defaultGroup === "share"}
      >
        <div className="space-y-4">
          <ReportCard input={reportInput} />
          <FamilyVerdictCard data={shareData} />
        </div>
      </Disclosure>
    </section>
  );
}
