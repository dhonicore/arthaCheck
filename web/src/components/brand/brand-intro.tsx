"use client";

/**
 * Premium brand entrance: on first entry per browser session, the ArthaCheck
 * wordmark fades in centred on a full-screen theme canvas, then travels home
 * into the existing top-left navigation position via a shared-element
 * transition while the overlay lifts to reveal the interface.
 *
 * Contract:
 * - Total choreography is BRAND_INTRO_TOTAL_MS (2s: 400 entrance + 500 hold
 *   + 750 flight + 350 reveal).
 * - Entrance, flight and reveal all use cubic-bezier curves with y in
 *   [0, 1] — no spring, no bounce, no abrupt opacity cuts.
 * - Typography, colours and page layout are untouched: the resting nav
 *   lockup renders byte-identical markup to the pre-intro header.
 * - Plays once per session (sessionStorage); skipped under
 *   prefers-reduced-motion; SSR renders the plain lockup with no overlay,
 *   so there is no hydration mismatch or layout shift.
 */

import * as React from "react";
import { LayoutGroup, motion } from "motion/react";
import { Logomark } from "@/components/loan-xray/logomark";
import { useReducedMotionSafe } from "@/lib/motion-presets";

/** Shared-element identity linking the splash lockup to the nav lockup. */
export const BRAND_INTRO_LAYOUT_ID = "arthacheck-brand-lockup";
/** LayoutGroup scope for the intro handoff. */
export const BRAND_INTRO_GROUP_ID = "arthacheck-brand-intro";
/** Session flag: the intro plays once per tab session. */
export const BRAND_INTRO_STORAGE_KEY = "arthacheck-brand-intro-played";

/**
 * Choreography timeline (ms, from overlay mount):
 * - 0–400:     wordmark entrance (fade + gentle rise).
 * - 400–900:   quiet hold so the wordmark reads.
 * - 900–1650:  shared-element flight to the nav slot.
 * - 1650–2000: interface reveal and settlement.
 */
export const BRAND_INTRO_ENTER_MS = 400;
export const BRAND_INTRO_HOLD_MS = 500;
export const BRAND_INTRO_SPLASH_MS = BRAND_INTRO_ENTER_MS + BRAND_INTRO_HOLD_MS;
export const BRAND_INTRO_MORPH_MS = 750;
export const BRAND_INTRO_REVEAL_MS = 350;
export const BRAND_INTRO_TOTAL_MS =
  BRAND_INTRO_SPLASH_MS + BRAND_INTRO_MORPH_MS + BRAND_INTRO_REVEAL_MS;

/** Wordmark entrance: soft ease-out, gentle arrival, no rebound. */
export const BRAND_INTRO_ENTER_EASE = [0.22, 1, 0.36, 1] as const;
/** Shared-element flight: natural acceleration, smooth deceleration, no bounce. */
export const BRAND_INTRO_MORPH_EASE = [0.65, 0, 0.35, 1] as const;
/** Interface reveal: smooth deceleration into rest. */
export const BRAND_INTRO_REVEAL_EASE = [0.22, 1, 0.36, 1] as const;
export const BRAND_INTRO_ENTER_TRANSITION = {
  duration: BRAND_INTRO_ENTER_MS / 1000,
  ease: BRAND_INTRO_ENTER_EASE,
} as const;
export const BRAND_INTRO_MORPH_TRANSITION = {
  duration: BRAND_INTRO_MORPH_MS / 1000,
  ease: BRAND_INTRO_MORPH_EASE,
} as const;
export const BRAND_INTRO_REVEAL_TRANSITION = {
  duration: BRAND_INTRO_REVEAL_MS / 1000,
  ease: BRAND_INTRO_REVEAL_EASE,
} as const;

/** Canvas veil held during the flight: the lockup stays visible over the page. */
export const BRAND_INTRO_VEIL_OPACITY = 0.12;

export type BrandIntroStage = "idle" | "splash" | "settle" | "reveal" | "done";

const BrandIntroStageContext = React.createContext<BrandIntroStage>("done");

/** In-memory fallback when sessionStorage is unavailable (private browsing). */
let brandIntroPlayedInMemory = false;

function readIntroPlayed(): boolean {
  try {
    return window.sessionStorage.getItem(BRAND_INTRO_STORAGE_KEY) !== null;
  } catch {
    return brandIntroPlayedInMemory;
  }
}

function writeIntroPlayed(): void {
  try {
    window.sessionStorage.setItem(BRAND_INTRO_STORAGE_KEY, "1");
  } catch {
    brandIntroPlayedInMemory = true;
  }
}

/** Pure decision helper (unit-tested): play only for unseen, full-motion visits. */
export function shouldPlayBrandIntro(options: {
  stored: boolean;
  reduceMotion: boolean;
}): boolean {
  return !options.stored && !options.reduceMotion;
}

const NAV_ICON_CLASS = "size-[26px] shrink-0";
const NAV_TEXT_CLASS = "truncate text-[16px] font-semibold tracking-[-0.01em] text-ink";

/**
 * Drop-in replacement for the inner header brand (Logomark + wordmark).
 * The resting output is the exact pre-intro markup; only during the flight
 * does it render the shared-element wrapper, with an identically-sized
 * invisible placeholder holding the nav slot while the splash owns the brand.
 */
export function BrandLockup({ gapClassName = "gap-2.5" }: { gapClassName?: string }) {
  const stage = React.useContext(BrandIntroStageContext);

  if (stage === "settle" || stage === "reveal") {
    return (
      <motion.span
        layoutId={BRAND_INTRO_LAYOUT_ID}
        transition={BRAND_INTRO_MORPH_TRANSITION}
        data-testid="brand-intro-target"
        className={`flex items-center ${gapClassName}`}
      >
        <Logomark className={NAV_ICON_CLASS} />
        <span className={NAV_TEXT_CLASS}>ArthaCheck</span>
      </motion.span>
    );
  }

  if (stage === "splash") {
    return (
      <span
        aria-hidden="true"
        data-testid="brand-intro-placeholder"
        className="contents invisible"
      >
        <Logomark className={NAV_ICON_CLASS} />
        <span className={NAV_TEXT_CLASS}>ArthaCheck</span>
      </span>
    );
  }

  return (
    <>
      <Logomark className={NAV_ICON_CLASS} />
      <span className={NAV_TEXT_CLASS}>ArthaCheck</span>
    </>
  );
}

function BrandIntroOverlay({ stage }: { stage: BrandIntroStage }) {
  if (stage === "idle" || stage === "done") return null;
  const isSplash = stage === "splash";
  const isSettle = stage === "settle";
  const isReveal = stage === "reveal";

  // The canvas dissolves *under* the flight so the lockup stays visible the
  // whole way home: 1 → veil across the 750ms flight (same ease as the
  // flight, so the dissolve feels coupled), then veil → 0 across the 350ms
  // reveal. No blank frames, no abrupt cuts.

  return (
    <motion.div
      aria-hidden="true"
      data-testid="brand-intro-overlay"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-canvas px-6"
      style={{ pointerEvents: isSplash ? "auto" : "none" }}
      initial={{ opacity: 0 }}
      animate={{ opacity: isSplash ? 1 : isSettle ? BRAND_INTRO_VEIL_OPACITY : 0 }}
      transition={
        isReveal
          ? BRAND_INTRO_REVEAL_TRANSITION
          : isSettle
            ? BRAND_INTRO_MORPH_TRANSITION
            : BRAND_INTRO_ENTER_TRANSITION
      }
    >
      {isSplash && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={BRAND_INTRO_ENTER_TRANSITION}
        >
          <motion.span
            layoutId={BRAND_INTRO_LAYOUT_ID}
            transition={BRAND_INTRO_MORPH_TRANSITION}
            data-testid="brand-intro-splash"
            className="flex items-center gap-3.5"
          >
            <Logomark className="size-[44px] shrink-0" />
            <span className="text-[30px] font-semibold tracking-[-0.01em] text-ink">
              ArthaCheck
            </span>
          </motion.span>
        </motion.div>
      )}
    </motion.div>
  );
}

export function BrandIntroProvider({ children }: { children: React.ReactNode }) {
  const reduceMotion = useReducedMotionSafe();
  const [stage, setStage] = React.useState<BrandIntroStage>("idle");

  /* eslint-disable react-hooks/set-state-in-effect -- SSR/hydration parity requires idle-first render + mount hydration */
  React.useEffect(() => {
    if (!shouldPlayBrandIntro({ stored: readIntroPlayed(), reduceMotion })) {
      setStage("done");
      return;
    }
    let cancelled = false;
    setStage("splash");
    const settleTimer = window.setTimeout(() => {
      if (!cancelled) setStage("settle");
    }, BRAND_INTRO_SPLASH_MS);
    const revealTimer = window.setTimeout(() => {
      if (!cancelled) setStage("reveal");
    }, BRAND_INTRO_SPLASH_MS + BRAND_INTRO_MORPH_MS);
    const doneTimer = window.setTimeout(() => {
      if (cancelled) return;
      writeIntroPlayed();
      setStage("done");
    }, BRAND_INTRO_TOTAL_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(settleTimer);
      window.clearTimeout(revealTimer);
      window.clearTimeout(doneTimer);
    };
  }, [reduceMotion]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Keep the nav slot fixed under the flight: no scroll jump can offset the
  // shared-element landing while the overlay is alive.
  React.useEffect(() => {
    if (stage !== "splash" && stage !== "settle" && stage !== "reveal") return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
    };
  }, [stage]);

  return (
    <BrandIntroStageContext.Provider value={stage}>
      <LayoutGroup id={BRAND_INTRO_GROUP_ID}>
        {children}
        <BrandIntroOverlay stage={stage} />
      </LayoutGroup>
    </BrandIntroStageContext.Provider>
  );
}
