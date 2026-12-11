"use client";

import * as React from "react";
import { Languages } from "lucide-react";
import { LANGUAGES, useLanguage } from "@/lib/i18n";

/** Compact language switcher for the core financial labels. */
export function LanguageSelector() {
  const { language, setLanguage, t } = useLanguage();
  const [open, setOpen] = React.useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={t("language.label")}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-12 min-w-12 items-center justify-center gap-1.5 rounded-[10px] border border-hairline bg-surface px-2 text-[12px] font-medium text-ink transition-colors hover:bg-sandbox focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/15 sm:px-2.5"
      >
        <Languages className="size-4" aria-hidden="true" />
        <span className="hidden sm:inline">
          {LANGUAGES.find((option) => option.id === language)?.nativeLabel ?? "English"}
        </span>
      </button>
      {open && (
        <div
          role="menu"
          aria-label={t("language.label")}
          className="absolute right-0 z-50 mt-1 min-w-[150px] rounded-[12px] border border-hairline bg-surface p-1 shadow-card"
        >
          {LANGUAGES.map((option) => (
            <button
              key={option.id}
              type="button"
              role="menuitemradio"
              aria-checked={language === option.id}
              onClick={() => {
                setLanguage(option.id);
                setOpen(false);
              }}
              className={`flex min-h-12 w-full items-center rounded-[8px] px-3 text-left text-[13px] transition-colors ${
                language === option.id
                  ? "bg-sandbox font-medium text-ink"
                  : "text-label hover:bg-sandbox"
              }`}
            >
              {option.nativeLabel}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
