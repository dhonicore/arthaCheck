"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";

interface TenureInputProps {
  id?: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  placeholder?: string;
}

export function TenureInput({
  id,
  label,
  value,
  onChange,
  placeholder = "24",
}: TenureInputProps) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium text-muted-ink">
        {label}
      </label>
      <Input
        id={id}
        inputMode="numeric"
        placeholder={placeholder}
        value={value || ""}
        onChange={(event) => {
          const raw = event.target.value.replace(/\D/g, "");
          onChange(raw ? Number(raw) : 0);
        }}
        className="touch-target h-12 rounded-input text-lg tabular-figures"
        aria-label={label}
      />
    </div>
  );
}
