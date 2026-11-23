"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface SegmentedTabsProps {
  value: "scan" | "manual" | null;
  onChange: (value: "scan" | "manual") => void;
  children: React.ReactNode;
}

export function SegmentedTabs({ value, onChange, children }: SegmentedTabsProps) {
  return (
    <div className="w-full">
      <div
        role="tablist"
        aria-label="Loan entry method"
        className="mx-auto mb-6 grid w-full max-w-md grid-cols-2 rounded-input bg-sandbox p-[3px]"
      >
        <TabButton
          id="tab-scan"
          active={value === "scan"}
          onClick={() => onChange("scan")}
          ariaControls="panel-scan"
        >
          Scan Loan Offer
        </TabButton>
        <TabButton
          id="tab-manual"
          active={value === "manual"}
          onClick={() => onChange("manual")}
          ariaControls="panel-manual"
        >
          Rough Numbers
        </TabButton>
      </div>
      {children}
    </div>
  );
}

function TabButton({
  id,
  active,
  onClick,
  children,
  ariaControls,
}: {
  id: string;
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  ariaControls: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="tab"
      aria-selected={active}
      aria-controls={ariaControls}
      onClick={onClick}
      className={cn(
        "touch-target relative inline-flex items-center justify-center rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
        active
          ? "border border-hairline bg-surface text-ink"
          : "border border-transparent text-muted-ink hover:text-ink"
      )}
    >
      {children}
    </button>
  );
}

interface SegmentedPanelProps {
  value: "scan" | "manual";
  current: "scan" | "manual";
  id: string;
  children: React.ReactNode;
}

export function SegmentedPanel({ value, current, id, children }: SegmentedPanelProps) {
  if (value !== current) return null;
  return (
    <div
      id={id}
      role="tabpanel"
      aria-labelledby={`tab-${value}`}
      className="surface-card p-4 sm:p-6"
    >
      {children}
    </div>
  );
}
