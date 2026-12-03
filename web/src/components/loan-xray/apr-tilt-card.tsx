"use client";

import * as React from "react";
import {
  animate,
  motion,
  useInView,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";

import type { MotionValue } from "motion/react";
import { PRESS_SPRING } from "@/lib/motion-presets";

function subscribeFinePointer(notify: () => void): () => void {
  const query = window.matchMedia("(hover: hover) and (pointer: fine)");
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

function readFinePointer(): boolean {
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

/**
 * True only on devices with a fine hover-capable pointer.
 * Server snapshot is false so SSR and the first client paint match (static card).
 */
function useFinePointer(): boolean {
  return React.useSyncExternalStore(subscribeFinePointer, readFinePointer, () => false);
}

interface AprTiltLayers {
  figureStyle: { x: MotionValue<number>; y: MotionValue<number> };
  infoStyle: { x: MotionValue<number>; y: MotionValue<number> };
  glareBackground: MotionValue<string>;
  glareOpacity: MotionValue<number>;
  shadowX: MotionValue<number>;
  shadowOpacity: MotionValue<number>;
}

interface AprTiltCardProps {
  children: (layers: AprTiltLayers) => React.ReactNode;
  className?: string;
  /**
   * Master switch for the effect. Both the landing-page hero and the Cost
   * receipt card pass true; the card itself stays fully interactive.
   * Touch and reduced-motion safeguards apply on top of this.
   */
  active?: boolean;
  /**
   * Freezes float, tilt and reflection while a shared-layout transition runs.
   * The static branch is used so no transform competes with layout projection.
   */
  paused?: boolean;
}

/**
 * Interactive 3D tilt for the True APR card (hero and Cost receipt).
 * Styling stays with the caller; this component only owns the interaction.
 * Ambient levitation lives on an outer layer so it never competes with the
 * tilt/lift/press transforms: outer bobs, inner tilts, and the two compose.
 * - Tilt: max 6deg per axis, perspective 1200px, velocity-aware spring return.
 * - Hover elevation (-5px) and gentle press compression (0.985), springs only.
 * - Subtle inner parallax + cursor glare + tilt-linked shadow (transform only).
 * - Ambient levitation pauses on hover, offscreen, hidden tab or transition lock.
 * - Motion values + springs only; no React state per pointer move.
 * - Touch: press feedback only, never cursor tilt. Reduced motion: fully static.
 */
export function AprTiltCard({ children, className, active = true, paused = false }: AprTiltCardProps) {
  const reduceMotion = useReducedMotion();
  const finePointer = useFinePointer();
  const enabled = active && finePointer && !reduceMotion && !paused;
  const [hovering, setHovering] = React.useState(false);
  const trackRef = React.useRef<HTMLDivElement>(null);

  // Normalised cursor position across the card (0..1, centre 0.5).
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const nx = useTransform(px, [0, 1], [-0.5, 0.5]);
  const ny = useTransform(py, [0, 1], [-0.5, 0.5]);

  const rotateY = useSpring(useTransform(nx, [-0.5, 0.5], [-6, 6]), {
    stiffness: 200,
    damping: 24,
    mass: 0.6,
  });
  const rotateX = useSpring(useTransform(ny, [-0.5, 0.5], [6, -6]), {
    stiffness: 200,
    damping: 24,
    mass: 0.6,
  });

  // Subtle inner parallax: APR figure drifts slightly more than supporting info.
  const figureX = useSpring(useTransform(rotateY, [-6, 6], [-4, 4]), {
    stiffness: 200,
    damping: 26,
  });
  const figureY = useSpring(useTransform(rotateX, [-6, 6], [-3, 3]), {
    stiffness: 200,
    damping: 26,
  });
  const infoX = useSpring(useTransform(rotateY, [-6, 6], [-2, 2]), {
    stiffness: 200,
    damping: 26,
  });
  const infoY = useSpring(useTransform(rotateX, [-6, 6], [-1.5, 1.5]), {
    stiffness: 200,
    damping: 26,
  });

  // Faint cursor-following light reflection (pointer-events-none overlay).
  const glareX = useTransform(px, [0, 1], [0, 100]);
  const glareY = useTransform(py, [0, 1], [0, 100]);
  const glareBackground = useMotionTemplate`radial-gradient(circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.10), transparent 62%)`;
  const glareOpacity = useSpring(useMotionValue(hovering ? 1 : 0), {
    stiffness: 200,
    damping: 28,
  });

  // Dynamic soft shadow that follows the tilt (transform + opacity only).
  const shadowX = useSpring(useTransform(rotateY, [-6, 6], [7, -7]), {
    stiffness: 180,
    damping: 26,
  });
  const shadowOpacity = useSpring(useTransform(ny, [-0.5, 0.5], [0.32, 0.42]), {
    stiffness: 180,
    damping: 26,
  });

  // At rest the card levitates gently; pointer motion alone drives tilt.
  // Both run on motion values with no React state per frame.

  // Ambient levitation: a 5.5s ease-in-out bob on the OUTER layer, outside
  // the perspective container so the inner tilt keeps its perspective.
  // It runs only while the card is visible, the tab is visible, nobody is
  // interacting and no shared-layout move is locked. Stopping always
  // settles back to 0 first, so hover takeover and float resume never snap.
  const floatY = useMotionValue(0);
  const ambientRef = React.useRef<HTMLDivElement>(null);
  const ambientInView = useInView(ambientRef, { amount: 0.3 });
  const [tabVisible, setTabVisible] = React.useState(
    () => typeof document === "undefined" || document.visibilityState === "visible",
  );
  const floatActive =
    enabled && !hovering && ambientInView && tabVisible && !paused;

  React.useEffect(() => {
    const onVisibility = () => setTabVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    let controls: { stop(): void } | undefined;
    if (!floatActive) {
      controls = animate(floatY, 0, { duration: 0.6, ease: "easeInOut" });
    } else {
      void (async () => {
        if (Math.abs(floatY.get()) > 0.3) {
          await animate(floatY, 0, { duration: 0.35, ease: "easeInOut" });
          if (cancelled) return;
        }
        if (cancelled) return;
        controls = animate(floatY, [0, -5, 0], {
          duration: 5.5,
          repeat: Infinity,
          ease: "easeInOut",
        });
      })();
    }
    return () => {
      cancelled = true;
      controls?.stop();
    };
  }, [floatActive, floatY]);

  // Shadow breathes with the levitation: the higher the card, the smaller
  // and softer the shadow. Combined with the tilt-linked values, so both
  // layers stay in sync without sharing a transform.
  const shadowFloatScale = useTransform(floatY, [0, -5], [1, 0.95]);
  const shadowFloatFade = useTransform(floatY, [0, -5], [1, 0.88]);
  const shadowOpacityCombined = useTransform(
    [shadowOpacity, shadowFloatFade],
    ([base, fade]: number[]) => base * fade,
  );

  // Neutral layers for the static branch. During a shared-layout move the
  // active springs may still hold a tilt/float offset, so they must not be
  // applied to the card while layout projection owns the transform.
  const stillX = useMotionValue(0);
  const stillY = useMotionValue(0);
  const stillOpacity = useMotionValue(0);
  const stillLayers: AprTiltLayers = {
    figureStyle: { x: stillX, y: stillY },
    infoStyle: { x: stillX, y: stillY },
    glareBackground,
    glareOpacity: stillOpacity,
    shadowX: stillX,
    shadowOpacity: stillOpacity,
  };

  React.useEffect(() => {
    glareOpacity.set(enabled && hovering ? 1 : 0);
  }, [enabled, hovering, glareOpacity]);

  React.useEffect(() => {
    if (!paused) return;
    px.set(0.5);
    py.set(0.5);
    glareOpacity.set(0);
    // Clear the stale hover flag after the commit so the effect body stays
    // side-effect-safe; the static branch already ignores it while paused.
    const frame = window.requestAnimationFrame(() => setHovering(false));
    return () => window.cancelAnimationFrame(frame);
  }, [paused, px, py, glareOpacity]);

  const handlePointerMove = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!enabled) return;
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      const rect = trackRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0 || rect.height === 0) return;
      px.set(Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)));
      py.set(Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)));
    },
    [enabled, px, py],
  );

  const handlePointerEnter = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!enabled) return;
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      setHovering(true);
    },
    [enabled],
  );

  const handlePointerLeave = React.useCallback(() => {
    px.set(0.5);
    py.set(0.5);
    setHovering(false);
  }, [px, py]);

  if (!enabled) {
    // Touch devices get gentle press feedback without cursor tilt; reduced
    // motion and transition locks stay fully static. Plain div on the server
    // so the first paint matches (no layout shift after hydration).
    if (!finePointer && !reduceMotion && !paused) {
      return (
        <motion.div
          whileTap={{ scale: 0.985 }}
          transition={PRESS_SPRING}
          className={className}
        >
          {children(stillLayers)}
        </motion.div>
      );
    }
    return <div className={className}>{children(stillLayers)}</div>;
  }

  return (
    <motion.div
      ref={ambientRef}
      initial={false}
      style={{ y: floatY }}
      className={className}
    >
    <div
      ref={trackRef}
      onPointerMove={handlePointerMove}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      style={{ perspective: 1200 }}
    >
      <div className="relative">
        <motion.div
          aria-hidden="true"
          style={{ x: shadowX, opacity: shadowOpacityCombined, scaleX: shadowFloatScale }}
          className="pointer-events-none absolute -bottom-5 right-10 left-10 h-9 rounded-full bg-black/45 blur-2xl"
        />
        <motion.div
          whileHover={enabled ? { y: -5 } : undefined}
          whileTap={enabled ? { scale: 0.985 } : undefined}
          transition={
            enabled ? { type: "spring", stiffness: 580, damping: 34 } : { duration: 0 }
          }
          style={{
            rotateX,
            rotateY,
            transformStyle: "preserve-3d",
          }}
          className="relative will-change-transform"
        >
          {children({
            figureStyle: { x: figureX, y: figureY },
            infoStyle: { x: infoX, y: infoY },
            glareBackground,
            glareOpacity,
            shadowX,
            shadowOpacity,
          })}
        </motion.div>
      </div>
    </div>
    </motion.div>
  );
}
