import { Suspense } from "react";
import { CheckRisksScreen } from "./risks-client";

export default function CheckRisksPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<main className="app-shell py-10" aria-busy="true" />}>
      <RisksRouteContent params={params} />
    </Suspense>
  );
}

async function RisksRouteContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CheckRisksScreen id={id} />;
}
