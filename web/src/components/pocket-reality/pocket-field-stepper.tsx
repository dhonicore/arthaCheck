"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { pressMotion } from "@/lib/motion-presets";
import { Input } from "@/components/ui/input";
import { formatINRInput } from "@/lib/math";
import { STEPPER_STEP, stepAmount } from "@/lib/survival";
import { numericErrorMessage, parseNumericInput, type NumericInputError } from "@/lib/values";
import { formatINRInWords } from "@/lib/words";
import { useLanguage } from "@/lib/i18n";

interface PocketFieldStepperProps {
  id: string;
  label: string;
  sublabel?: string;
  value: number;
  onChange: (next: number) => void;
  allowZero?: boolean;
}

export function PocketFieldStepper({
  id,
  label,
  sublabel,
  value,
  onChange,
  allowZero = false,
}: PocketFieldStepperProps) {
  const errorId = `${id}-error`;
  const wordsId = `${id}-words`;

  const reduceMotion = useReducedMotion();
  const { language } = useLanguage();

  const [text, setText] = React.useState(formatINRInput(value));
  const [error, setError] = React.useState<NumericInputError>(null);
  const focusedRef = React.useRef(false);
  const lastValueRef = React.useRef(value);

  React.useEffect(() => {
    if (focusedRef.current) return;
    if (value !== lastValueRef.current) {
      lastValueRef.current = value;
      setText(formatINRInput(value));
      setError(null);
    }
  }, [value]);

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value;
    const parsed = parseNumericInput(raw, { allowEmpty: allowZero });
    if (parsed.error || (!allowZero && parsed.value === 0)) {
      setText(raw);
      setError(parsed.error ?? "zero");
      return;
    }
    setError(null);
    const next = parsed.value ?? 0;
    lastValueRef.current = next;
    setText(formatINRInput(next));
    onChange(next);
  };

  const handleBlur = () => {
    focusedRef.current = false;
    setText(formatINRInput(value));
    setError(null);
  };

  const handleStep = (delta: number) => {
    const next = stepAmount(value, delta);
    const clamped = !allowZero && next === 0 ? STEPPER_STEP : next;
    lastValueRef.current = clamped;
    setText(formatINRInput(clamped));
    setError(null);
    onChange(clamped);
  };

  const message = numericErrorMessage(error);
  // Number words are English-only for now; hide them in translated UI rather
  // than mixing scripts. The numeric figure and ₹ formatting remain.
  const words =
    language === "en" ? (value > 0 ? formatINRInWords(value) : allowZero ? "Zero rupees" : null) : null;

  return (
    <div className="min-w-0">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-[13px] font-medium text-label">
          {label}
        </label>
        {sublabel && <span className="text-[12px] text-muted-ink">{sublabel}</span>}
      </div>

      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 select-none text-[14px] text-muted-ink"
          >
            ₹
          </span>
          <Input
            id={id}
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            value={text}
            onChange={handleInputChange}
            onFocus={() => {
              focusedRef.current = true;
            }}
            onBlur={handleBlur}
            aria-invalid={Boolean(message)}
            aria-describedby={`${words ? wordsId : ""} ${message ? errorId : ""}`.trim() || undefined}
            className="h-[52px] rounded-[12px] border-field-border bg-field py-0 pr-3 pl-9 text-[17px] font-medium tabular-figures shadow-[var(--shadow-input)] focus-visible:border-ink focus-visible:ring-2 focus-visible:ring-ink/15 md:text-[17px]"
          />
        </div>

        <motion.button
          type="button"
          onClick={() => handleStep(-STEPPER_STEP)}
          disabled={allowZero ? value <= 0 : value <= STEPPER_STEP}
          aria-label={`Decrease ${label} by ₹1,000`}
          {...pressMotion(reduceMotion)}
          className="inline-flex h-[52px] min-w-[68px] shrink-0 items-center justify-center rounded-[12px] border border-hairline bg-surface px-2.5 text-[12px] font-medium tabular-figures text-ink transition-colors hover:bg-sandbox focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
        >
          -₹1,000
        </motion.button>
        <motion.button
          type="button"
          onClick={() => handleStep(STEPPER_STEP)}
          aria-label={`Increase ${label} by ₹1,000`}
          {...pressMotion(reduceMotion)}
          className="inline-flex h-[52px] min-w-[68px] shrink-0 items-center justify-center rounded-[12px] border border-hairline bg-surface px-2.5 text-[12px] font-medium tabular-figures text-ink transition-colors hover:bg-sandbox focus-visible:outline-none"
        >
          +₹1,000
        </motion.button>
      </div>

      {message ? (
        <p id={errorId} role="alert" className="mt-1.5 text-[12px] leading-relaxed text-danger">
          {message}
        </p>
      ) : words ? (
        <p id={wordsId} className="mt-1.5 text-[12px] leading-relaxed text-muted-ink">
          {words}
        </p>
      ) : null}
    </div>
  );
}
