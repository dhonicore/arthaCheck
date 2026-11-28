import { describe, expect, it } from "vitest";
import {
  DRAWER_SPRING,
  EXPAND_TRANSITION,
  MOTION_CEILING_SECONDS,
  OVERLAY_FADE,
  PANEL_TRANSITION,
  PRESS_SPRING,
  SCREEN_TRANSITION,
  STAGGER_STEP_SECONDS,
  TAB_INDICATOR_SPRING,
  drawerMotion,
  expandMotion,
  panelMotion,
  pressMotion,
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
});
