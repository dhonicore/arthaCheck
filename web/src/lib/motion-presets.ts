/**
 * Restrained application-wide motion language (motion/react).
 *
 * Rules: opacity/transform only, ≤350ms, no choreography delays beyond a
 * 60ms stagger, springs only where touch or overlap is involved. Every
 * factory takes the `useReducedMotion()` flag and returns inert values
 * when motion is reduced, so call sites stay single-line.
 */
import { useSyncExternalStore } from "react";
import type { Transition, Variants } from "motion/react";
import { MOTION_EASE } from "./motion";

/** Hard ceiling for any authored duration. */
export const MOTION_CEILING_SECONDS = 0.35;

/** Physical-feeling springs. Damping stays high: arrival, never bounce. */
export const TAB_INDICATOR_SPRING: Transition = {
  type: "spring",
  stiffness: 500,
  damping: 40,
  mass: 0.9,
};
export const PRESS_SPRING: Transition = {
  type: "spring",
  stiffness: 550,
  damping: 32,
};
export const DRAWER_SPRING: Transition = {
  type: "spring",
  stiffness: 380,
  damping: 40,
};

export const SCREEN_TRANSITION: Transition = { duration: 0.28, ease: MOTION_EASE };
export const PANEL_TRANSITION: Transition = { duration: 0.22, ease: MOTION_EASE };
export const EXPAND_TRANSITION: Transition = { duration: 0.28, ease: MOTION_EASE };
export const OVERLAY_FADE: Transition = { duration: 0.2, ease: MOTION_EASE };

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
export function panelMotion(reduceMotion: boolean | null) {
  return {
    initial: { opacity: 0, x: reduceMotion ? 0 : 14 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: reduceMotion ? 0 : -14 },
    transition: reduceMotion ? { duration: 0 } : PANEL_TRANSITION,
  };
}

/** Tactile primary-action press: subtle lift on hover, firm press on tap. */
export function pressMotion(reduceMotion: boolean | null) {
  // Keep the same prop shape on server and client; only the values go inert
  // under reduced motion, so gesture attributes hydrate consistently.
  return {
    whileHover: { scale: reduceMotion ? 1 : 1.015 },
    whileTap: { scale: reduceMotion ? 1 : 0.97 },
    transition: reduceMotion ? { duration: 0 } : PRESS_SPRING,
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
