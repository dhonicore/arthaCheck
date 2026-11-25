/**
 * No budget route exists in the M2/M3 build. The cashflow CTA therefore renders
 * a non-interactive "Coming next" row instead of linking to a fake destination.
 */
export const BUDGET_ROUTE: string | null = null;

export function budgetRouteHref(emi: number): string | null {
  if (!BUDGET_ROUTE) return null;
  const params = new URLSearchParams({ emi: String(emi) });
  return `${BUDGET_ROUTE}?${params.toString()}`;
}

export function auditBudgetHref(emi: number, principal: number, apr: number | null): string {
  const params = new URLSearchParams({
    emi: String(emi),
    principal: String(principal),
  });
  if (apr !== null) params.set("apr", apr.toFixed(1));
  return `/budget?${params.toString()}`;
}
