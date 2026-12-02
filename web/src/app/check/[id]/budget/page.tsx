import { Suspense } from "react";
import { CheckBudgetScreen } from "./budget-client";

export default function CheckBudgetPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<main className="app-shell py-10" aria-busy="true" />}>
      <BudgetRouteContent params={params} />
    </Suspense>
  );
}

async function BudgetRouteContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CheckBudgetScreen id={id} />;
}
