"use client";

/** Icon-only theme control. The theme lives on <html> so every semantic token
 * changes together; the preference is stored locally and never sent anywhere. */

import { AnimatePresence, motion } from "motion/react";
import { Moon, Sun } from "lucide-react";
import * as React from "react";
import { useSyncExternalStore } from "react";
import { iconSwapMotion } from "@/lib/motion-presets";
import { useReducedMotionSafe } from "@/lib/motion-presets";

const STORAGE_KEY = "arthacheck-theme";
const EVENT = "arthacheck-theme-change";
type Theme = "light" | "dark";

function subscribe(callback: () => void): () => void {
  window.addEventListener(EVENT, callback);
  return () => window.removeEventListener(EVENT, callback);
}

function getSnapshot(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function getServerSnapshot(): Theme {
  return "light";
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const reduceMotion = useReducedMotionSafe();

  // Follow the OS while the user has no explicit choice stored.
  React.useEffect(() => {
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(STORAGE_KEY);
    } catch {
      return;
    }
    if (stored === "light" || stored === "dark") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      document.documentElement.dataset.theme = media.matches ? "dark" : "light";
      window.dispatchEvent(new Event(EVENT));
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Private browsing can deny storage; the in-memory theme still works.
    }
    window.dispatchEvent(new Event(EVENT));
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      aria-pressed={theme === "dark"}
      title={theme === "dark" ? "Light mode" : "Dark mode"}
      className="inline-flex size-12 shrink-0 items-center justify-center rounded-full border border-hairline bg-surface text-ink transition-colors hover:bg-sandbox focus-visible:outline-none"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme}
          {...iconSwapMotion(reduceMotion)}
          className="flex items-center justify-center"
        >
          {theme === "dark" ? (
            <Moon className="size-5" aria-hidden="true" />
          ) : (
            <Sun className="size-5" aria-hidden="true" />
          )}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
