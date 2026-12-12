/** Regression coverage for the premium brand entrance.
 * Uses deterministic server renders only — no network, no timers.
 */
import { describe, expect, it } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import {
  BRAND_INTRO_ENTER_MS,
  BRAND_INTRO_HOLD_MS,
  BRAND_INTRO_LAYOUT_ID,
  BRAND_INTRO_MORPH_EASE,
  BRAND_INTRO_MORPH_MS,
  BRAND_INTRO_REVEAL_MS,
  BRAND_INTRO_SPLASH_MS,
  BRAND_INTRO_STORAGE_KEY,
  BRAND_INTRO_TOTAL_MS,
  BRAND_INTRO_VEIL_OPACITY,
  BrandIntroProvider,
  BrandLockup,
  shouldPlayBrandIntro,
} from "./brand-intro";

describe("brand intro timeline", () => {
  it("follows the specified 400 / 500 / 750 / 350 choreography", () => {
    expect(BRAND_INTRO_ENTER_MS).toBe(400);
    expect(BRAND_INTRO_HOLD_MS).toBe(500);
    expect(BRAND_INTRO_SPLASH_MS).toBe(
      BRAND_INTRO_ENTER_MS + BRAND_INTRO_HOLD_MS,
    );
    expect(BRAND_INTRO_MORPH_MS).toBe(750);
    expect(BRAND_INTRO_REVEAL_MS).toBe(350);
    expect(BRAND_INTRO_TOTAL_MS).toBe(
      BRAND_INTRO_SPLASH_MS + BRAND_INTRO_MORPH_MS + BRAND_INTRO_REVEAL_MS,
    );
    expect(BRAND_INTRO_TOTAL_MS).toBe(2000);
  });

  it("holds a partial veil during the flight: no blank frame, no hard cut", () => {
    // The canvas dissolves under the flight instead of vanishing, so the
    // shared-element stays visible the whole way home.
    expect(BRAND_INTRO_VEIL_OPACITY).toBeGreaterThan(0);
    expect(BRAND_INTRO_VEIL_OPACITY).toBeLessThan(0.5);
  });
  it("uses natural acceleration with smooth deceleration and no bounce", () => {
    // Cubic-bezier easings (not springs): y control points stay within
    // [0, 1], so every phase eases without overshoot.
    expect(BRAND_INTRO_MORPH_EASE).toHaveLength(4);
    const [, y1, , y2] = BRAND_INTRO_MORPH_EASE;
    for (const y of [y1, y2]) {
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(1);
    }
  });

  it("persists the once-per-session flag under a stable key", () => {
    expect(BRAND_INTRO_STORAGE_KEY).toBe("arthacheck-brand-intro-played");
    expect(BRAND_INTRO_LAYOUT_ID).toContain("arthacheck-brand");
  });
});

describe("shouldPlayBrandIntro", () => {
  it("plays only for unseen full-motion visits", () => {
    expect(shouldPlayBrandIntro({ stored: false, reduceMotion: false })).toBe(true);
    expect(shouldPlayBrandIntro({ stored: true, reduceMotion: false })).toBe(false);
    expect(shouldPlayBrandIntro({ stored: false, reduceMotion: true })).toBe(false);
    expect(shouldPlayBrandIntro({ stored: true, reduceMotion: true })).toBe(false);
  });
});

describe("brand lockup SSR", () => {
  it("renders the exact nav wordmark with no overlay outside a session", () => {
    const html = renderToString(React.createElement(BrandLockup));
    expect(html).toContain("ArthaCheck");
    expect(html).toContain("size-[26px]");
    expect(html).toContain("text-[16px]");
    expect(html).not.toContain("brand-intro-overlay");
  });

  it("server render matches the resting header: no overlay, no splash", () => {
    const html = renderToString(
      React.createElement(
        BrandIntroProvider,
        null,
        React.createElement(BrandLockup),
      ),
    );
    expect(html).toContain("ArthaCheck");
    expect(html).not.toContain("brand-intro-overlay");
    expect(html).not.toContain("brand-intro-splash");
    expect(html).not.toContain("brand-intro-placeholder");
  });
});
