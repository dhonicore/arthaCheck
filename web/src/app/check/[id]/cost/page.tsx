import { Suspense } from "react";
import { CheckCostScreen } from "./cost-client";

export default function CheckCostPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<main className="app-shell py-10" aria-busy="true" />}>
      <CostRouteContent params={params} />
    </Suspense>
  );
}

async function CostRouteContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CheckCostScreen id={id} />;
}
