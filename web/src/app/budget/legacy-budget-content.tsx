"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { PocketRealityScreen } from "@/components/pocket-reality/pocket-reality-screen";
import {
  checkBudgetHref,
  createCheckSession,
  saveCheckSession,
} from "@/lib/check-session";
import type { AuditFinding } from "@/lib/routes";

export interface LegacyBudgetInitial {
  emi: number;
  principal: number | null;
  tenure: number | null;
  deductions: number | null;
  insurancePremium: number | null;
  findings: AuditFinding[];
  /** True when the address bar carried financial figures (legacy share/bookmark URL). */
  hasFinancialParams: boolean;
}

/**
 * Legacy `/budget?emi=…` entry point. When the URL carries financial figures,
 * migrate them once into an opaque tab-scoped check session and canonicalize
 * the address bar to `/check/[id]/budget` so no loan figures remain visible.
 * Plain `/budget` (defaults, no figures in URL) renders as before.
 */
export function LegacyBudgetContent({ initial }: { initial: LegacyBudgetInitial }) {
  const router = useRouter();

  React.useEffect(() => {
    if (!initial.hasFinancialParams) return;
    const session = createCheckSession({
      principal: initial.principal,
      emi: initial.emi,
      tenure: initial.tenure,
      deductions: initial.deductions,
    });
    if (initial.insurancePremium !== null) {
      saveCheckSession({ ...session, insurancePremium: initial.insurancePremium });
    }
    router.replace(checkBudgetHref(session.id));
  }, [
    router,
    initial.hasFinancialParams,
    initial.principal,
    initial.emi,
    initial.tenure,
    initial.deductions,
    initial.insurancePremium,
  ]);

  if (initial.hasFinancialParams) {
    return <main className="min-h-dvh bg-canvas px-4 py-5 sm:px-12" aria-busy="true" />;
  }

  return (
    <PocketRealityScreen
      initialContext={{
        emi: initial.emi,
        principal: initial.principal,
        tenure: initial.tenure,
        deductions: initial.deductions,
        apr: null,
        insurancePremium: initial.insurancePremium,
        findings: initial.findings,
      }}
    />
  );
}
