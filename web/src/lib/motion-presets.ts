/**
 * Application-wide motion language (motion/react).
 *
 * Rules: opacity/transform only, ≤350ms, no choreography delays beyond a
 * 60ms stagger, springs only where touch or overlap is involved. Every
 * factory takes the `useReducedMotion()` flag and returns inert values
 * when motion is reduced, so call sites stay single-line.
 *
 * Phase 1 (interaction-craft): single system — elastic press + squash,
 * velocity-aware springs, direction-aware panels, icon swaps and
 * interruptible layouts. No second animation system.
 */
import { useSyncExternalStore } from "react";
import type { Transition, Variants } from "motion/react";
import { DURATION_MEDIUM_SECONDS, MOTION_EASE } from "./motion";

/** Hard ceiling for any authored duration. */
export const MOTION_CEILING_SECONDS = 0.35;

/** Physical-feeling springs. Damping stays high: arrival, never bounce. */
export const TAB_INDICATOR_SPRING: Transition = {
  type: "spring",
  stiffness: 550,
  damping: 38,
  mass: 0.85,
};
export const PRESS_SPRING: Transition = {
  type: "spring",
  stiffness: 580,
  damping: 34,
  mass: 0.75,
};
export const DRAWER_SPRING: Transition = {
  type: "spring",
  stiffness: 380,
  damping: 40,
};
/** Interruptible layout / shared-element morph. Velocity-aware, firm. */
export const LAYOUT_SPRING: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 38,
  mass: 0.9,
};
/** Dropzone anticipation: quick, light, interruptible. */
export const DROP_SPRING: Transition = {
  type: "spring",
  stiffness: 380,
  damping: 30,
  mass: 0.8,
};

export const SCREEN_TRANSITION: Transition = { duration: 0.28, ease: MOTION_EASE };
export const PANEL_TRANSITION: Transition = { duration: 0.22, ease: MOTION_EASE };
export const EXPAND_TRANSITION: Transition = { duration: 0.28, ease: MOTION_EASE };
export const OVERLAY_FADE: Transition = { duration: 0.2, ease: MOTION_EASE };
export const ICON_SWAP_TRANSITION: Transition = { duration: 0.18, ease: [0.16, 1, 0.3, 1] };

export function screenVariants(reduceMotion: boolean | null): Variants {
  if (reduceMotion) {
    return {
      initial: { opacity: 1, y: 0 },
      animate: { opacity: 1, y: 0 },
      exit: { opacity: 1, y: 0, pointerEvents: "none" },
    };
  }
  return {
    initial: { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -10, pointerEvents: "none" },
  };
}

export function screenTransition(reduceMotion: boolean | null): Transition {
  return reduceMotion ? { duration: 0 } : SCREEN_TRANSITION;
}

/** Tab panel crossfade with a short directional slide. */
export function panelMotion(reduceMotion: boolean | null, direction = 1) {
  const dir = direction >= 0 ? 1 : -1;
  return {
    initial: { opacity: 0, x: reduceMotion ? 0 : 14 * dir },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: reduceMotion ? 0 : -12 * dir },
    transition: reduceMotion ? { duration: 0 } : PANEL_TRANSITION,
  };
}

/** Tactile elastic press: subtle hover swell; tap squashes (wide + short).
 *  Hover stays scale-only so the button settles back to exactly rest;
 *  financial text never scales — only the button container transforms. */
export function pressMotion(reduceMotion: boolean | null) {
  // Keep the same prop shape on server and client; only the values go inert
  // under reduced motion, so gesture attributes hydrate consistently.
  if (reduceMotion) {
    return {
      whileHover: { scale: 1 },
      whileTap: { scale: 1 },
      transition: { duration: 0 },
    };
  }
  return {
    whileHover: { scale: 1.015 },
    whileTap: { scale: 0.98, scaleX: 1.012, scaleY: 0.978 },
    transition: PRESS_SPRING,
  };
}

/** Trailing-arrow nudge is CSS-driven (`.cta-arrow` in globals.css),
 *  triggered by the whole control via the parent's `group` class, so taps,
 *  keyboard focus and hover all nudge the arrow with zero JS. */

/** Animated icon swap: rotate + scale, opacity only. Interruptible. */
export function iconSwapMotion(reduceMotion: boolean | null) {
  return {
    initial: reduceMotion ? false : { opacity: 0, rotate: -30, scale: 0.8 },
    animate: { opacity: 1, rotate: 0, scale: 1 },
    exit: reduceMotion ? { opacity: 0 } : { opacity: 0, rotate: 30, scale: 0.8 },
    transition: reduceMotion ? { duration: 0 } : ICON_SWAP_TRANSITION,
  };
}

/** Interruptible layout morph for expanding cards / shared elements. */
export function layoutMotion(reduceMotion: boolean | null) {
  return {
    layout: !reduceMotion,
    transition: reduceMotion ? { duration: 0 } : LAYOUT_SPRING,
  };
}

/** Upload hover / drop anticipation. Transform-only, interruptible. */
export function dropAnticipation(reduceMotion: boolean | null, dragging: boolean) {
  return {
    animate: {
      scale: reduceMotion ? 1 : dragging ? 1.015 : 1,
      y: reduceMotion ? 0 : dragging ? -2 : 0,
    },
    transition: reduceMotion ? { duration: 0 } : DROP_SPRING,
  };
}

/** Bottom-sheet / side-drawer arrival. */
export function drawerMotion(reduceMotion: boolean | null) {
  return {
    initial: { opacity: 0, y: reduceMotion ? 0 : 48 },
    animate: { opacity: 1, y: 0 },
    exit: reduceMotion ? { opacity: 0 } : { opacity: 0, y: 48 },
    transition: reduceMotion ? { duration: 0 } : DRAWER_SPRING,
  };
}

/** Reversible velocity-aware drawer drag: bounded rubber-band, no bounce.
 *  Drag only downward (top: 0), elastic 0.2 keeps resistance; release beyond
 *  120px or 600 velocity closes, otherwise springs back interruptibly. */
export function drawerDragMotion(reduceMotion: boolean | null) {
  if (reduceMotion) {
    return { drag: false as const };
  }
  return {
    drag: "y" as const,
    dragConstraints: { top: 0 },
    dragElastic: 0.2,
    dragMomentum: false,
  };
}

/** Subtle verification check pop: scale only, high damping, no bounce. */
export function checkPopMotion(reduceMotion: boolean | null) {
  return {
    initial: reduceMotion ? false : { opacity: 0, scale: 0.6 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.6 },
    transition: reduceMotion
      ? { duration: 0 }
      : { type: "spring" as const, stiffness: 500, damping: 36, mass: 0.7 },
  };
}

/** Determinate progress fill: scaleX only, transform origin left. */
export function progressFillMotion(reduceMotion: boolean | null, fraction: number) {
  return {
    animate: { scaleX: reduceMotion ? 1 : Math.min(1, Math.max(0, fraction)) },
    transition: reduceMotion ? { duration: 0 } : { duration: DURATION_MEDIUM_SECONDS, ease: MOTION_EASE },
  };
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

const reducedMotionSnapshot = () => window.matchMedia(REDUCED_MOTION_QUERY).matches;
const serverReducedMotionSnapshot = () => false;

/** SSR-safe flag: first client render matches the server, then updates. */
export function useReducedMotionSafe(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    reducedMotionSnapshot,
    serverReducedMotionSnapshot,
  );
}

/** Smooth height expand/collapse for accordions and breakdowns. */
export function expandMotion(reduceMotion: boolean | null) {
  return {
    initial: { height: 0, opacity: 0 },
    animate: { height: "auto", opacity: 1 },
    exit: { height: 0, opacity: 0 },
    transition: reduceMotion ? { duration: 0 } : EXPAND_TRANSITION,
  };
}

/** Coordinated entrances: parent staggers, children rise. */
export const STAGGER_STEP_SECONDS = 0.05;

export function staggerParent(reduceMotion: boolean | null, step = STAGGER_STEP_SECONDS): Variants {
  if (reduceMotion) return {};
  return { animate: { transition: { staggerChildren: step, delayChildren: 0.02 } } };
}

export function riseChild(reduceMotion: boolean | null): Variants {
  if (reduceMotion) return {};
  return {
    initial: { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.3, ease: MOTION_EASE } },
  };
}
