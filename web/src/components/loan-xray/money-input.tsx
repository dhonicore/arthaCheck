"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { formatINRInput } from "@/lib/math";
import {
  caretAfterDigits,
  countDigits,
  numericErrorMessage,
  parseNumericInput,
  parseRateInput,
  type NumericInputError,
} from "@/lib/values";
import { formatINRInWords } from "@/lib/words";

interface MoneyInputProps {
  id?: string;
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  placeholder?: string;
  autoFocus?: boolean;
  optional?: boolean;
  allowEmpty?: boolean;
  allowZero?: boolean;
  showWords?: boolean;
  inputClassName?: string;
  externalError?: string | null;
  helper?: React.ReactNode;
  /** Compact variant for the Start numbers card (44px, 15px, tighter padding). */
  compact?: boolean;
}

export function MoneyInput({
  id,
  label,
  value,
  onChange,
  placeholder = "0",
  autoFocus,
  optional = false,
  allowEmpty = optional,
  allowZero = false,
  showWords = true,
  inputClassName,
  externalError,
  helper,
  compact = false,
}: MoneyInputProps) {
  const generatedId = React.useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const wordsId = `${inputId}-words`;

  const [text, setText] = React.useState(value !== null ? formatINRInput(value) : "");
  const [error, setError] = React.useState<NumericInputError>(null);
  const [touched, setTouched] = React.useState(false);
  const lastValidRef = React.useRef<number | null>(value);
  const focusedRef = React.useRef(false);
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const caretAnchorRef = React.useRef<number | null>(null);

  // Restore the caret after live regrouping (runs post-commit, so the digit
  // the user just typed stays under the caret instead of jumping to the end).
  React.useLayoutEffect(() => {
    if (caretAnchorRef.current === null) return;
    const anchor = caretAnchorRef.current;
    caretAnchorRef.current = null;
    const element = inputRef.current;
    if (element) {
      const position = caretAfterDigits(element.value, anchor);
      try {
        element.setSelectionRange(position, position);
      } catch {
        /* Non-text inputs (e.g. in tests) ignore caret placement. */
      }
    }
  });

  React.useEffect(() => {
    if (focusedRef.current) return;
    if (value === null) {
      if (lastValidRef.current !== null) {
        lastValidRef.current = null;
        setText("");
      }
      return;
    }
    if (value !== lastValidRef.current) {
      lastValidRef.current = value;
      setText(formatINRInput(value));
      setError(null);
    }
  }, [value]);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value;
    const caret = event.target.selectionStart ?? raw.length;
    const parsed = parseNumericInput(raw, { allowEmpty });
    if (parsed.error || (!allowZero && parsed.value === 0)) {
      setText(raw);
      setError(parsed.error ?? "zero");
      lastValidRef.current = null;
      onChange(null);
      return;
    }
    setError(null);
    const next = parsed.value;
    lastValidRef.current = next;
    setText(next === null ? "" : formatINRInput(next));
    caretAnchorRef.current = countDigits(raw.slice(0, caret));
    onChange(next);
  };

  const handleBlur = () => {
    focusedRef.current = false;
    setTouched(true);
    const parsed = parseNumericInput(text, { allowEmpty });
    if (parsed.error || (!allowZero && parsed.value === 0)) {
      setError(parsed.error ?? "zero");
      return;
    }
    if (parsed.value !== null) {
      setText(formatINRInput(parsed.value));
      lastValidRef.current = parsed.value;
    }
  };

  const localMessage = numericErrorMessage(error);
  const showLocalError = Boolean(localMessage && (touched || text.length > 0));
  const message = externalError ?? (showLocalError ? localMessage : null);
  const words =
    showWords && value !== null
      ? formatINRInWords(value)
      : optional && helper === undefined
        ? "Optional"
        : null;
  const helperText = message ? null : helper ?? words;

  return (
    <div className="min-w-0">
      <label htmlFor={inputId} className="mb-2 block text-[13px] font-medium text-label">
        {label}
      </label>
      <div className="relative flex items-center">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-4 select-none text-[14px] font-normal text-muted-ink"
        >
          ₹
        </span>
        <Input
          id={inputId}
          ref={inputRef}
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          autoFocus={autoFocus}
          placeholder={placeholder.replace(/^₹\s*/, "")}
          value={text}
          onChange={handleChange}
          onFocus={() => {
            focusedRef.current = true;
          }}
          onBlur={handleBlur}
          aria-invalid={Boolean(message)}
          aria-describedby={
            `${helperText ? wordsId : ""} ${message ? errorId : ""}`.trim() || undefined
          }
          className={compact ? `h-11 rounded-[10px] border-field-border bg-field py-0 pl-8 pr-2 text-[15px] font-medium tabular-figures shadow-[var(--shadow-input)] placeholder:text-placeholder focus-visible:border-ink focus-visible:ring-2 focus-visible:ring-ink/15 ${inputClassName ?? ""}` : `h-[52px] rounded-[12px] border-field-border bg-field py-0 pl-9 pr-4 text-[17px] font-medium tabular-figures shadow-[var(--shadow-input)] placeholder:text-placeholder focus-visible:border-ink focus-visible:ring-2 focus-visible:ring-ink/15 md:text-[17px] ${inputClassName ?? ""}`}
        />
      </div>
      {message ? (
        <p id={errorId} role="alert" className="mt-1.5 text-[13px] leading-[1.45] text-danger">
          {message}
        </p>
      ) : helperText ? (
        <p id={wordsId} className="mt-1.5 text-[13px] leading-[1.45] text-muted-ink">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}

interface RateInputProps {
  id?: string;
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  placeholder?: string;
  optional?: boolean;
  externalError?: string | null;
  helper?: React.ReactNode;
  compact?: boolean;
}

export function RateInput({
  id,
  label,
  value,
  onChange,
  placeholder = "e.g. 12.5",
  optional = true,
  externalError,
  helper,
  compact = false,
}: RateInputProps) {
  const generatedId = React.useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const helperId = `${inputId}-helper`;

  const [text, setText] = React.useState(value !== null ? String(value) : "");
  const [error, setError] = React.useState<NumericInputError>(null);
  const [touched, setTouched] = React.useState(false);
  const lastValidRef = React.useRef<number | null>(value);
  const focusedRef = React.useRef(false);

  React.useEffect(() => {
    if (focusedRef.current) return;
    if (value === null) {
      if (lastValidRef.current !== null) {
        lastValidRef.current = null;
        setText("");
      }
      return;
    }
    if (value !== lastValidRef.current) {
      lastValidRef.current = value;
      setText(String(value));
      setError(null);
    }
  }, [value]);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value;
    const parsed = parseRateInput(raw, { allowEmpty: optional });
    if (parsed.error) {
      setText(raw);
      setError(parsed.error);
      lastValidRef.current = null;
      onChange(null);
      return;
    }
    setError(null);
    lastValidRef.current = parsed.value;
    setText(raw);
    onChange(parsed.value);
  };

  const handleBlur = () => {
    focusedRef.current = false;
    setTouched(true);
    const parsed = parseRateInput(text, { allowEmpty: optional });
    if (parsed.error) {
      setError(parsed.error);
      return;
    }
    if (parsed.value !== null) {
      setText(String(parsed.value));
      lastValidRef.current = parsed.value;
    }
  };

  const localMessage = numericErrorMessage(error);
  const showLocalError = Boolean(localMessage && (touched || text.length > 0));
  const message = externalError ?? (showLocalError ? localMessage : null);
  const helperText = message ? null : helper ?? (optional ? "Optional" : null);

  return (
    <div className="min-w-0">
      <label htmlFor={inputId} className="mb-2 block text-[13px] font-medium text-label">
        {label}
      </label>
      <div className="relative flex items-center">
        <Input
          id={inputId}
          inputMode="decimal"
          autoComplete="off"
          placeholder={placeholder}
          value={text}
          onChange={handleChange}
          onFocus={() => {
            focusedRef.current = true;
          }}
          onBlur={handleBlur}
          aria-invalid={Boolean(message)}
          aria-describedby={
            `${helperText ? helperId : ""} ${message ? errorId : ""}`.trim() || undefined
          }
          className={compact ? "h-11 rounded-[10px] border-field-border bg-field py-0 pl-3 pr-[62px] text-[15px] font-medium tabular-figures shadow-[var(--shadow-input)] placeholder:text-placeholder focus-visible:border-ink focus-visible:ring-2 focus-visible:ring-ink/15" : "h-[52px] rounded-[12px] border-field-border bg-field py-0 pl-4 pr-[74px] text-[17px] font-medium tabular-figures shadow-[var(--shadow-input)] placeholder:text-placeholder focus-visible:border-ink focus-visible:ring-2 focus-visible:ring-ink/15 md:text-[17px]"}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-4 select-none text-[13px] text-muted-ink"
        >
          % p.a.
        </span>
      </div>
      {message ? (
        <p id={errorId} role="alert" className="mt-1.5 text-[13px] leading-[1.45] text-danger">
          {message}
        </p>
      ) : helperText ? (
        <p id={helperId} className="mt-1.5 text-[13px] leading-[1.45] text-muted-ink">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
