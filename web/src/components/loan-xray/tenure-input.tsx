"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import {
  numericErrorMessage,
  parseNumericInput,
  type NumericInputError,
} from "@/lib/values";

interface TenureInputProps {
  id?: string;
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  placeholder?: string;
  externalError?: string | null;
}

export function TenureInput({
  id,
  label,
  value,
  onChange,
  placeholder = "24",
  externalError,
}: TenureInputProps) {
  const generatedId = React.useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;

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
    const parsed = parseNumericInput(raw, { allowEmpty: false });
    if (parsed.error || parsed.value === 0) {
      setText(raw);
      setError(parsed.error ?? "zero");
      lastValidRef.current = null;
      onChange(null);
      return;
    }
    setError(null);
    lastValidRef.current = parsed.value;
    setText(parsed.value === null ? "" : String(parsed.value));
    onChange(parsed.value);
  };

  const handleBlur = () => {
    focusedRef.current = false;
    setTouched(true);
    const parsed = parseNumericInput(text, { allowEmpty: false });
    if (parsed.error || parsed.value === 0) {
      setError(parsed.error ?? "zero");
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

  return (
    <div className="min-w-0">
      <label htmlFor={inputId} className="mb-2 block text-[13px] font-medium text-label">
        {label}
      </label>
      <div className="relative flex items-center">
        <Input
          id={inputId}
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          placeholder={placeholder}
          value={text}
          onChange={handleChange}
          onFocus={() => {
            focusedRef.current = true;
          }}
          onBlur={handleBlur}
          aria-invalid={Boolean(message)}
          aria-describedby={message ? errorId : undefined}
          className="h-[52px] rounded-[12px] border-field-border bg-field py-0 pl-4 pr-20 text-[17px] font-medium tabular-figures shadow-[inset_0_1px_2px_rgba(20,19,15,0.04)] placeholder:text-[#9B978C] focus-visible:border-ink focus-visible:ring-2 focus-visible:ring-ink/15 md:text-[17px]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-4 select-none text-[13px] text-muted-ink"
        >
          months
        </span>
      </div>
      {message ? (
        <p id={errorId} role="alert" className="mt-1.5 text-[13px] leading-[1.45] text-danger">
          {message}
        </p>
      ) : null}
    </div>
  );
}
