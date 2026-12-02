/** Regression coverage for the budget hydration mismatch.
 *
 * Root cause: PocketRealityScreen read the browser-only session hand-off
 * (sessionStorage) inside a useState initializer, so SSR HTML always rendered
 * the fallback note while hydration with a stored audit rendered the backend
 * note — a classic SSR/client divergence.
 *
 * The fix keeps the first render SSR-safe ("pending") and only hydrates
 * session data inside a mount effect. These tests lock that behaviour:
 *  1. Server rendering never claims backend/fallback before establishment.
 *  2. No browser-only storage read happens during render (only in effects).
 */
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";
import React from "react";
import { PocketRealityScreen } from "./pocket-reality-screen";
import { LoanXRayScreen } from "../loan-xray/loan-xray-screen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => undefined, replace: () => undefined }),
}));

const here = dirname(fileURLToPath(import.meta.url));
const pocketSource = readFileSync(resolve(here, "pocket-reality-screen.tsx"), "utf8");
const loanSource = readFileSync(
  resolve(here, "../loan-xray/loan-xray-screen.tsx"),
  "utf8",
);

describe("finance engine note hydration parity", () => {
  it("budget SSR first render shows the pending note, not a claimed source", () => {
    const html = renderToString(
      React.createElement(PocketRealityScreen, {
        initialContext: {
          emi: 5000,
          principal: 100000,
          tenure: 24,
          deductions: 5200,
          apr: 23.7,
        },
      }),
    );
    expect(html).toContain("data-testid=\"finance-engine-note\"");
    expect(html).toContain("Preparing calculation");
    expect(html).not.toContain("Figures calculated by the Python engine");
    expect(html).not.toContain("backend unavailable");
    expect(html).not.toContain("could not be reached");
  });

  it("loan-xray SSR first render shows the pending note, not a claimed source", () => {
    const html = renderToString(React.createElement(LoanXRayScreen));
    // The landing screen carries no engine-status line: the only honest
    // pre-input state is the intent picker with no computed figures.
    expect(html).not.toContain("data-testid=\"finance-engine-note\"");
    expect(html).toContain("What do you have?");
    expect(html).not.toContain("Figures calculated by the Python engine");
    expect(html).not.toContain("Preparing calculation");
  });

  it("budget screen never reads session storage during render", () => {
    // The regression pattern was useState(() => loadAuditSession()): a
    // browser-only read that diverges between SSR (null) and hydration
    // (stored audit). Session reads must only happen inside useEffect.
    expect(pocketSource).not.toMatch(/useState\(\s*\(\s*\)\s*=>\s*loadAuditSession/);
    expect(pocketSource).toMatch(/useEffect\(\(\) => \{[\s\S]*?loadAuditSession\(\)/);
    // Initial render state must be SSR-deterministic.
    expect(pocketSource).toMatch(/useState<FinanceSource>\("pending"\)/);
    expect(pocketSource).not.toContain("suppressHydrationWarning");
  });

  it("neither screen hides mismatches or disables SSR", () => {
    for (const source of [pocketSource, loanSource]) {
      expect(source).not.toContain("suppressHydrationWarning");
      expect(source).not.toMatch(/dynamic\(.*ssr:\s*false/);
    }
  });
});
