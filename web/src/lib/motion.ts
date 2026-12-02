export const MOTION_DURATION_MS = 350;
export const MOTION_DURATION_SECONDS = MOTION_DURATION_MS / 1000;
export const MOTION_EASE = [0.2, 0.8, 0.2, 1] as const;
export const MOTION_EASE_CSS = "cubic-bezier(0.2, 0.8, 0.2, 1)";

/** Centralised duration tokens (seconds). New motion uses these; every
 *  authored transition stays at or under MOTION_CEILING_SECONDS except the
 *  one-shot signature APR reveal, which may use SLOW once per check. */
export const DURATION_FAST_SECONDS = 0.15;
export const DURATION_MEDIUM_SECONDS = 0.25;
export const DURATION_SLOW_SECONDS = 0.4;
export const DURATION_FAST_MS = 150;
export const DURATION_MEDIUM_MS = 250;
export const DURATION_SLOW_MS = 400;
export const MOTION_TRANSITION = {
  duration: MOTION_DURATION_SECONDS,
  ease: MOTION_EASE,
} as const;

/** Shared APR card: one identity, two host views (hero ↔ receipt). */
export const SHARED_APR_LAYOUT_ID = "loan-truth-apr-card";
export const SHARED_APR_LAYOUT_GROUP = "loan-truth";
/** Firm arrival with no rebound; layoutId owns position/size/radius. */
export const SHARED_APR_SPRING = {
  type: "spring",
  stiffness: 400,
  damping: 38,
  mass: 0.9,
  restDelta: 0.5,
} as const;
/** Upper bound for locking the hero's 3D layers during a transition. */
export const SHARED_APR_SETTLE_MS = 520;

function bezierCoordinate(t: number, p1: number, p2: number): number {
  const inverse = 1 - t;
  return 3 * inverse * inverse * t * p1 + 3 * inverse * t * t * p2 + t * t * t;
}

function bezierSlope(t: number, p1: number, p2: number): number {
  const inverse = 1 - t;
  return 3 * inverse * inverse * p1 + 6 * inverse * t * (p2 - p1) + 3 * t * t * (1 - p2);
}

export function createCubicBezierEasing(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): (progress: number) => number {
  return (progress: number) => {
    if (progress <= 0) return 0;
    if (progress >= 1) return 1;

    let t = progress;
    for (let i = 0; i < 8; i++) {
      const x = bezierCoordinate(t, x1, x2) - progress;
      if (Math.abs(x) < 1e-6) break;
      const slope = bezierSlope(t, x1, x2);
      if (Math.abs(slope) < 1e-6) break;
      t -= x / slope;
      t = Math.min(1, Math.max(0, t));
    }

    let low = 0;
    let high = 1;
    if (Math.abs(bezierCoordinate(t, x1, x2) - progress) > 1e-4) {
      for (let i = 0; i < 20; i++) {
        const x = bezierCoordinate(t, x1, x2);
        if (Math.abs(x - progress) < 1e-6) break;
        if (x < progress) low = t;
        else high = t;
        t = (low + high) / 2;
      }
    }

    return bezierCoordinate(t, y1, y2);
  };
}

export const easeMotion = createCubicBezierEasing(...MOTION_EASE);
