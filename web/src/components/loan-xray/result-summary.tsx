"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatINR, formatPercent, getAprSemanticColor } from "@/lib/math";
import { SpringFigure } from "./spring-figure";
import type { LoanResult } from "@/lib/math";

interface ResultSummaryProps {
  result: LoanResult;
  advertisedRate?: number | null;
}

export function ResultSummary({ result, advertisedRate }: ResultSummaryProps) {
  const showAprBadge =
    advertisedRate &&
    result.trueApr !== null &&
    result.trueApr > advertisedRate + 1;

  const aprColor = getAprSemanticColor(result.trueApr);
  const totalOutflow = Math.max(1, result.netCash + result.totalInterestAndFees);
  const principalRatio = Math.min(
    100,
    Math.max(0, Math.round((result.netCash / totalOutflow) * 100))
  );
  const interestFeesRatio = Math.max(0, 100 - principalRatio);

  return (
    <div className="mt-6 rounded-card bg-sandbox p-5 space-y-6 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-sm font-semibold text-ink">Loan truth snapshot</h3>
        <p className="text-xs text-muted-ink">Borrowing cost, not household affordability</p>
      </div>

      {/* One dominant figure per section, with supporting numbers kept quiet. */}
      <div className="border-b border-hairline pb-5">
        <p className="text-[11px] font-semibold tracking-[0.14em] text-muted-ink uppercase">
          True APR
        </p>
        <div className="mt-2 flex flex-wrap items-baseline gap-3">
          {result.trueApr === null ? (
            <span className="tabular-figures text-5xl font-semibold tracking-tight text-muted-ink sm:text-6xl">
              —
            </span>
          ) : (
            <SpringFigure
              value={result.trueApr}
              precision={1}
              formatter={formatPercent}
              className={`text-5xl font-semibold tracking-[-0.04em] sm:text-6xl ${aprColor}`}
            />
          )}
          {showAprBadge && (
            <Badge variant="secondary" className="rounded-pill text-xs">
              Above advertised {formatPercent(advertisedRate)}
            </Badge>
          )}
        </div>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-ink">
          Effective annual cost on the cash you actually receive.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 sm:gap-8">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-ink">Cash in Hand</p>
          <SpringFigure
            value={result.netCash}
            formatter={formatINR}
            className="text-2xl font-semibold tracking-tight text-safe"
          />
          <p className="text-xs leading-relaxed text-muted-ink">
            {result.deductions > 0
              ? `After ${formatINR(result.deductions)} in upfront deductions`
              : "No upfront deductions entered"}
          </p>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-ink">Total You Pay Back</p>
          <SpringFigure
            value={result.totalPayback}
            formatter={formatINR}
            className="text-2xl font-semibold tracking-tight text-ink"
          />
          <p className="text-xs leading-relaxed text-muted-ink">
            {result.tenure} EMIs of {formatINR(result.emi)}
          </p>
        </div>
      </div>

      <div className="space-y-2.5 border-t border-hairline pt-4">
        <div
          className="flex h-2 w-full overflow-hidden rounded-pill bg-hairline"
          role="img"
          aria-label={`Cash in Hand ${principalRatio}% versus total interest and fees ${interestFeesRatio}%`}
        >
          <div
            className="h-full bg-safe transition-all duration-300"
            style={{ width: `${principalRatio}%` }}
          />
          <div
            className="h-full bg-caution transition-all duration-300"
            style={{ width: `${interestFeesRatio}%` }}
          />
        </div>
        <div className="flex flex-col gap-2 text-xs text-muted-ink sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-6">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-safe" aria-hidden="true" />
            <span>Cash in Hand (after deductions)</span>
            <span className="tabular-figures font-medium text-ink">
              {formatINR(result.netCash)} · {principalRatio}%
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-caution" aria-hidden="true" />
            <span>Total Interest &amp; Fees</span>
            <span className="tabular-figures font-medium text-ink">
              {formatINR(result.totalInterestAndFees)} · {interestFeesRatio}%
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

interface KfsDiffSummaryProps {
  left: LoanResult;
  right: LoanResult;
  leftLabel?: string;
  rightLabel?: string;
}

export function KfsDiffSummary({
  left,
  right,
  leftLabel = "Offer A",
  rightLabel = "Offer B",
}: KfsDiffSummaryProps) {
  const samePrincipal = left.principal === right.principal;
  const sameTenure = left.tenure === right.tenure;
  const totalsComparable = samePrincipal && sameTenure;
  const principalGap = Math.abs(left.principal - right.principal);
  const tenureGap = Math.abs(left.tenure - right.tenure);

  const contextNote = totalsComparable
    ? "Emerald marks directly comparable lower-cost values."
    : "Different loan amounts or tenures: totals are context only. APR and foreclosure penalty are compared directly.";

  return (
    <Card className="surface-card">
      <CardHeader className="px-5 pb-3 sm:px-6">
        <CardTitle className="text-base">Side-by-side comparison</CardTitle>
        <p className="text-xs leading-relaxed text-muted-ink">{contextNote}</p>
        {!totalsComparable && (
          <p className="mt-2 text-xs leading-relaxed text-muted-ink">
            {!samePrincipal && `Principal gap: ${formatINR(principalGap)}. `}
            {!sameTenure && `Tenure gap: ${tenureGap} months.`}
          </p>
        )}
      </CardHeader>
      <CardContent className="px-5 sm:px-6">
        <table className="w-full table-fixed text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-hairline text-muted-ink">
              <th scope="col" className="w-[40%] py-2 pr-3 font-medium sm:pr-4">
                Metric
              </th>
              <th scope="col" className="w-[30%] py-2 pr-3 font-medium sm:pr-4">
                {leftLabel}
              </th>
              <th scope="col" className="w-[30%] py-2 font-medium">
                {rightLabel}
              </th>
            </tr>
          </thead>
          <tbody className="tabular-figures">
            <ComparisonRow
              label="Net Cash"
              left={left.netCash}
              right={right.netCash}
              formatter={formatINR}
              comparable={totalsComparable}
            />
            <ComparisonRow
              label="Total Payback"
              left={left.totalPayback}
              right={right.totalPayback}
              formatter={formatINR}
              comparable={totalsComparable}
            />
            <ComparisonRow
              label="True APR"
              left={left.trueApr}
              right={right.trueApr}
              formatter={(v) => (v === null ? "—" : formatPercent(v))}
            />
            <ComparisonRow
              label="Foreclosure Penalty"
              left={left.foreclosurePenalty}
              right={right.foreclosurePenalty}
              formatter={formatINR}
            />
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

function deltaText(label: string, difference: number, formatter: (value: number) => string): string {
  if (label === "True APR") return `${difference.toFixed(1)} pts lower`;
  return `${formatter(difference)} ${label === "Net Cash" ? "more" : "less"}`;
}

function ComparisonRow({
  label,
  left,
  right,
  formatter,
  comparable = true,
}: {
  label: string;
  left: number | null;
  right: number | null;
  formatter: (value: number) => string;
  comparable?: boolean;
}) {
  const better =
    comparable && left !== null && right !== null && left !== right
      ? label === "Net Cash"
        ? left > right
        : left < right
      : null;
  const difference =
    left !== null && right !== null ? Math.abs(left - right) : 0;
  const delta = comparable
    ? deltaText(label, difference, formatter)
    : `${formatter(difference)} gap · terms differ`;

  return (
    <tr className="border-b border-hairline last:border-0">
      <th scope="row" className="py-3 pr-3 font-sans font-normal leading-snug text-muted-ink sm:pr-4">
        {label}
      </th>
      <td className={`py-3 pr-3 align-top font-medium sm:pr-4 ${better === true ? "text-safe" : "text-ink"}`}>
        {left !== null ? formatter(left) : "—"}
        {difference > 0 &&
          (better === true || (!comparable && left !== null && right !== null && left > right)) && (
          <span className="mt-1 block text-[11px] font-normal leading-tight text-muted-ink whitespace-normal">
            {delta}
          </span>
        )}
      </td>
      <td className={`py-3 align-top font-medium ${better === false ? "text-safe" : "text-ink"}`}>
        {right !== null ? formatter(right) : "—"}
        {difference > 0 &&
          (better === false || (!comparable && left !== null && right !== null && right > left)) && (
          <span className="mt-1 block text-[11px] font-normal leading-tight text-muted-ink whitespace-normal">
            {delta}
          </span>
        )}
      </td>
    </tr>
  );
}
