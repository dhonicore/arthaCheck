"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { TAB_INDICATOR_SPRING, panelMotion } from "@/lib/motion-presets";
import { cn } from "@/lib/utils";

interface SegmentedTabsProps {
  value: "scan" | "manual";
  onChange: (value: "scan" | "manual") => void;
  children: React.ReactNode;
}

const TAB_ORDER = { scan: 0, manual: 1 } as const;

export function SegmentedTabs({ value, onChange, children }: SegmentedTabsProps) {
  const reduceMotion = useReducedMotion();
  const [direction, setDirection] = React.useState(1);
  const prevRef = React.useRef(value);

  React.useEffect(() => {
    if (prevRef.current !== value) {
      setDirection(TAB_ORDER[value] >= TAB_ORDER[prevRef.current] ? 1 : -1);
      prevRef.current = value;
    }
  }, [value]);

  return (
    <div className="w-full">
      <div
        role="tablist"
        aria-label="How you want to start"
        className="mb-5 inline-flex w-auto gap-[2px] rounded-[12px] bg-tab-track p-1"
      >
        <TabButton
          id="tab-scan"
          active={value === "scan"}
          onClick={() => onChange("scan")}
          ariaControls="panel-scan"
        >
          Upload offer
        </TabButton>
        <TabButton
          id="tab-manual"
          active={value === "manual"}
          onClick={() => onChange("manual")}
          ariaControls="panel-manual"
        >
          Type numbers
        </TabButton>
      </div>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div key={value} {...panelMotion(reduceMotion, direction)}>
          {children}
        </motion.div>
      </AnimatePresence>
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
  const reduceMotion = useReducedMotion();
  return (
    <button
      id={id}
      type="button"
      role="tab"
      aria-selected={active}
      aria-controls={ariaControls}
      onClick={onClick}
      className={cn(
        "relative inline-flex min-h-12 items-center justify-center rounded-[9px] px-[18px] text-[14px] whitespace-nowrap transition-colors outline-none",
        active ? "font-medium text-ink" : "font-normal text-muted-ink hover:text-ink"
      )}
    >
      {active && (
        <motion.span
          layoutId="entry-tab-indicator"
          data-testid="tab-indicator"
          aria-hidden="true"
          className="absolute inset-0 rounded-[9px] bg-surface shadow-[var(--shadow-subtle)]"
          transition={reduceMotion ? { duration: 0 } : TAB_INDICATOR_SPRING}
        />
      )}
      <span className="relative z-10">{children}</span>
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
    <div id={id} role="tabpanel" aria-labelledby={`tab-${value}`}>
      {children}
    </div>
  );
}
