"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { formatINRInput, parseINRInput } from "@/lib/math";

interface MoneyInputProps {
  id?: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  placeholder?: string;
  autoFocus?: boolean;
  optional?: boolean;
}

export function MoneyInput({
  id,
  label,
  value,
  onChange,
  placeholder = "0",
  autoFocus,
  optional = false,
}: MoneyInputProps) {
  const cleanPlaceholder = placeholder.replace(/^₹\s*/, "");

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-muted-ink">
          {label}
        </label>
        {optional && (
          <span className="text-xs text-muted-ink">Optional</span>
        )}
      </div>
      <div className="relative flex items-center">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3 select-none font-mono text-base text-muted-ink"
        >
          ₹
        </span>
        <Input
          id={id}
          inputMode="numeric"
          autoFocus={autoFocus}
          placeholder={cleanPlaceholder}
          value={formatINRInput(value)}
          onChange={(event) => {
            const parsed = parseINRInput(event.target.value);
            onChange(parsed);
          }}
          className="touch-target h-12 rounded-input pl-7 text-lg tabular-figures"
          aria-label={label}
        />
      </div>
    </div>
  );
}
