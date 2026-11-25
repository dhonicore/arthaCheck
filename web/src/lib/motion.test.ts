import { describe, expect, it } from "vitest";
import { createCubicBezierEasing, easeMotion, MOTION_DURATION_MS } from "./motion";

describe("motion easing", () => {
  it("uses the specified 350ms timing", () => {
    expect(MOTION_DURATION_MS).toBe(350);
  });

  it("pins the endpoints and stays monotonic", () => {
    const easing = createCubicBezierEasing(0.2, 0.8, 0.2, 1);
    expect(easing(0)).toBe(0);
    expect(easing(1)).toBe(1);
    let previous = 0;
    for (let i = 1; i <= 20; i++) {
      const value = easing(i / 20);
      expect(value).toBeGreaterThanOrEqual(previous - 1e-6);
      previous = value;
    }
  });

  it("front-loads progress like the specified curve", () => {
    expect(easeMotion(0.25)).toBeGreaterThan(0.25);
  });
});
