import { describe, expect, it } from "vitest";
import {
  DURATION_FAST_SECONDS,
  DURATION_MEDIUM_SECONDS,
  DURATION_SLOW_SECONDS,
} from "./motion";
import {
  DRAWER_SPRING,
  EXPAND_TRANSITION,
  LAYOUT_SPRING,
  MOTION_CEILING_SECONDS,
  OVERLAY_FADE,
  PANEL_TRANSITION,
  PRESS_SPRING,
  SCREEN_TRANSITION,
  STAGGER_STEP_SECONDS,
  TAB_INDICATOR_SPRING,
  checkPopMotion,
  drawerDragMotion,
  drawerMotion,
  expandMotion,
  iconSwapMotion,
  panelMotion,
  pressMotion,
  progressFillMotion,
  riseChild,
  screenTransition,
  screenVariants,
  staggerParent,
} from "./motion-presets";

function durations(value: unknown, found: number[] = []): number[] {
  if (typeof value !== "object" || value === null) return found;
  for (const [key, entry] of Object.entries(value)) {
    if (key === "duration" && typeof entry === "number") found.push(entry);
    else durations(entry, found);
  }
  return found;
}

describe("motion presets stay restrained", () => {
  it("caps every authored duration", () => {
    for (const preset of [
      SCREEN_TRANSITION,
      PANEL_TRANSITION,
      EXPAND_TRANSITION,
      OVERLAY_FADE,
    ]) {
      for (const duration of durations(preset)) {
        expect(duration).toBeLessThanOrEqual(MOTION_CEILING_SECONDS);
      }
    }
    expect(STAGGER_STEP_SECONDS).toBeLessThanOrEqual(0.08);
  });

  it("uses firm springs without bounce-prone softness", () => {
    for (const spring of [TAB_INDICATOR_SPRING, PRESS_SPRING, DRAWER_SPRING]) {
      expect(spring.type).toBe("spring");
      expect(spring.stiffness).toBeLessThanOrEqual(600);
      expect(spring.damping).toBeGreaterThanOrEqual(30);
    }
  });

  it("goes inert under reduced motion", () => {
    expect(screenTransition(true)).toEqual({ duration: 0 });
    expect(pressMotion(true)).toEqual({
      whileHover: { scale: 1 },
      whileTap: { scale: 1 },
      transition: { duration: 0 },
    });
    expect(staggerParent(true)).toEqual({});
    expect(riseChild(true)).toEqual({});
    expect(screenVariants(true).initial).toEqual({ opacity: 1, y: 0 });
    expect(screenVariants(true).exit).toHaveProperty("pointerEvents", "none");
    const panel = panelMotion(true);
    expect(panel.initial).toEqual({ opacity: 0, x: 0 });
    const drawer = drawerMotion(true);
    expect(drawer.initial).toEqual({ opacity: 0, y: 0 });
    const expand = expandMotion(true);
    expect(expand.transition).toEqual({ duration: 0 });
  });

  it("animates when motion is allowed", () => {
    expect(Object.keys(pressMotion(false))).toContain("whileTap");
    expect(Object.keys(screenVariants(false))).toEqual(["initial", "animate", "exit"]);
    expect(Object.keys(riseChild(false))).toEqual(["initial", "animate"]);
  });

  it("press feedback squashes without lifting or lingering", () => {
    const motion = pressMotion(false) as {
      whileHover: Record<string, number>;
      whileTap: Record<string, number>;
    };
    // Hover is scale-only so the button settles back to exactly rest.
    expect(motion.whileHover).toEqual({ scale: 1.015 });
    // Tap squashes gently (wide + short) for tactile arrival, then springs back.
    expect(motion.whileTap.scale).toBe(0.98);
    expect(motion.whileTap.scale).toBeLessThan(1);
    expect(motion.whileTap.scaleX).toBeGreaterThan(1);
    expect(motion.whileTap.scaleY).toBeLessThan(1);
  });

  it("centralizes durations on shared tokens", () => {
    expect(DURATION_FAST_SECONDS).toBe(0.15);
    expect(DURATION_MEDIUM_SECONDS).toBe(0.25);
    expect(DURATION_SLOW_SECONDS).toBe(0.4);
    expect(DURATION_FAST_SECONDS).toBeLessThan(DURATION_MEDIUM_SECONDS);
    expect(DURATION_MEDIUM_SECONDS).toBeLessThan(DURATION_SLOW_SECONDS);
    expect(progressFillMotion(false, 0.5).transition).toEqual({
      duration: DURATION_MEDIUM_SECONDS,
      ease: [0.2, 0.8, 0.2, 1],
    });
  });

  it("direction-aware panels slide with the navigation direction", () => {
    expect(panelMotion(false, 1).initial).toEqual({ opacity: 0, x: 14 });
    expect(panelMotion(false, -1).initial).toEqual({ opacity: 0, x: -14 });
    expect(panelMotion(false, 1).exit).toEqual({ opacity: 0, x: -12 });
    expect(panelMotion(false, -1).exit).toEqual({ opacity: 0, x: 12 });
  });

  it("icon swaps, check pops and drawers stay interruptible", () => {
    expect(iconSwapMotion(false).transition).toEqual({
      duration: 0.18,
      ease: [0.16, 1, 0.3, 1],
    });
    const pop = checkPopMotion(false) as { transition: { damping: number } };
    expect(pop.transition.damping).toBeGreaterThanOrEqual(30);
    expect(drawerDragMotion(false)).toMatchObject({
      drag: "y",
      dragConstraints: { top: 0 },
    });
    expect((drawerDragMotion(false) as { dragElastic: number }).dragElastic).toBeLessThanOrEqual(0.2);
    expect(LAYOUT_SPRING.damping).toBeGreaterThanOrEqual(30);
  });

  it("goes fully inert under reduced motion", () => {
    expect(iconSwapMotion(true).transition).toEqual({ duration: 0 });
    expect(checkPopMotion(true).transition).toEqual({ duration: 0 });
    expect(progressFillMotion(true, 0.5).transition).toEqual({ duration: 0 });
    expect(drawerDragMotion(true)).toEqual({ drag: false });
  });
});
