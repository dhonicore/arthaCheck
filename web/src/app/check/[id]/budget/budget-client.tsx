"use client";

import * as React from "react";
import { MissingCheckSession } from "@/components/ui/missing-check-session";
import { CheckProgress, CheckSteps } from "@/components/ui/check-steps";
import { PocketRealityScreen } from "@/components/pocket-reality/pocket-reality-screen";
import { saveAuditSession } from "@/lib/audit-session";
import { loadCheckSession, type CheckSession } from "@/lib/check-session";
import type { AuditFinding } from "@/lib/routes";

function findingsFromSession(session: CheckSession): AuditFinding[] {
  if (!session.audit) return [];
  const out: AuditFinding[] = [];
  for (const flag of session.audit.flags) {
    const family = (flag as { family?: unknown }).family;
    const status = (flag as { status?: unknown }).status;
    if (
      (family === "bundled_insurance" ||
        family === "penal_charges" ||
        family === "foreclosure_lockin" ||
        family === "cooling_off") &&
      (status === "potential" || status === "confirmed")
    ) {
      out.push({ family, status });
    }
  }
  return out;
}

/** Affordability destination: pocket reality bound to the check session. */
export function CheckBudgetScreen({ id }: { id: string }) {
  const [session, setSession] = React.useState<CheckSession | null | undefined>(undefined);

  React.useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- SSR/hydration parity requires null-first render + mount hydration */
    const next = loadCheckSession(id);
    setSession(next);
    /* eslint-enable react-hooks/set-state-in-effect */
    // Seed the legacy tab-scoped audit hand-off so contextual actions
    // (lender questions, scheme context) keep working unchanged.
    if (next?.audit) saveAuditSession(next.audit);
  }, [id]);

  if (session === undefined) {
    return <main className="app-shell py-10" aria-busy="true" />;
  }
  if (session === null) {
    return <MissingCheckSession id={id} />;
  }

  return (
    <PocketRealityScreen
      initialContext={{
        emi: session.loan.emi ?? 0,
        principal: session.loan.principal,
        tenure: session.loan.tenure,
        deductions: session.loan.deductions,
        apr: null,
        insurancePremium: session.insurancePremium,
        findings: findingsFromSession(session),
      }}
      editHref={`/?edit-check=${encodeURIComponent(id)}`}
      topNav={
        <>
          <CheckProgress active="budget" />
          <div className="mt-3 hidden sm:block">
            <CheckSteps
              id={id}
              active="budget"
              done={{
                cost: session.loan.principal !== null,
                risks: session.confirmed,
                budget: false,
              }}
            />
          </div>
        </>
      }
      sampleLoan={session.sampleLoan}
      redacted={session.audit !== null}
    />
  );
}
