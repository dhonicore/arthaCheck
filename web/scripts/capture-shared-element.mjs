/**
 * Shared-element APR hero ↔ receipt verification.
 * Captures forward/reverse transitions at 1440px and 390px in both themes,
 * normal and reduced motion, plus repeated navigation and console diagnostics.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const base =
  process.argv.find((arg) => arg.startsWith("--base="))?.split("=")[1] ?? "http://localhost:3000";
const OUT = resolve("artifacts/shared-element");
await mkdir(OUT, { recursive: true });

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
];
const THEMES = ["light", "dark"];
const MOTIONS = ["normal", "reduced"];
const ENTRY_URL = `${base}/?edit=1&principal=100000&emi=5000&tenure=24&deductions=5200`;
const SETTLE_MS = 700;

const report = {
  base,
  capturedAt: new Date().toISOString(),
  checks: [],
  consoleErrors: [],
  cycles: [],
};

const DIAGNOSTICS = () => {
  const card = document.querySelector('[data-testid="apr-shared-card"]');
  const rect = card?.getBoundingClientRect();
  const css = card ? getComputedStyle(card) : null;
  const figure = card?.querySelector("span[aria-label]");
  return {
    cards: document.querySelectorAll('[data-testid="apr-shared-card"]').length,
    rect: rect
      ? { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) }
      : null,
    radius: css?.borderRadius ?? null,
    transform: css?.transform ?? null,
    apr: figure?.getAttribute("aria-label") ?? null,
    overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    heading: document.querySelector("#true-apr-heading")?.textContent?.trim() ?? null,
  };
};

const browser = await chromium.launch({ headless: true });

for (const viewport of VIEWPORTS) {
  for (const theme of THEMES) {
    for (const motion of MOTIONS) {
      const tag = `${viewport.name}-${theme}-${motion}`;
      const withVideo = tag === "desktop-light-normal";
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        reducedMotion: motion === "reduced" ? "reduce" : "no-preference",
        recordVideo: withVideo ? { dir: OUT, size: viewport } : undefined,
      });
      await context.addInitScript((value) => {
        try {
          localStorage.setItem("arthacheck-theme", value);
        } catch {
          /* the inline bootstrap still defaults to light */
        }
      }, theme);

      const page = await context.newPage();
      page.on("console", (message) => {
        if (message.type() === "error" || /hydrat/i.test(message.text())) {
          report.consoleErrors.push({ tag, text: message.text().slice(0, 300) });
        }
      });
      page.on("pageerror", (error) => {
        report.consoleErrors.push({ tag, text: `pageerror: ${error.message.slice(0, 300)}` });
      });

      await page.goto(ENTRY_URL, { waitUntil: "networkidle" });
      await page.waitForSelector('[data-testid="apr-shared-card"]');
      await page.waitForTimeout(200);

      const entry = await page.evaluate(DIAGNOSTICS);
      await page.screenshot({ path: resolve(OUT, `01-entry-${tag}.png`) });
      report.checks.push({ tag, phase: "entry", ...entry });

      // Forward: hero → receipt. Capture early, middle and settled frames.
      await page.getByRole("button", { name: /See full receipt/ }).click({ force: true });
      const forwardFrames = [];
      for (const [index, delay] of [0, 90, 180, 320].entries()) {
        await page.waitForTimeout(delay);
        const frame = `02-forward-${tag}-f${index + 1}.png`;
        await page.screenshot({ path: resolve(OUT, frame) });
        forwardFrames.push({ frame, ...(await page.evaluate(DIAGNOSTICS)) });
      }
      await page.waitForTimeout(SETTLE_MS);
      const receipt = await page.evaluate(DIAGNOSTICS);
      await page.screenshot({ path: resolve(OUT, `03-receipt-${tag}.png`) });
      report.checks.push({ tag, phase: "receipt", ...receipt, frames: forwardFrames });

      // Reverse: receipt → hero via Edit loan (desktop xl button / mobile bar).
      await page.getByRole("button", { name: "Edit loan" }).click({ force: true });
      const reverseFrames = [];
      for (const [index, delay] of [0, 90, 180, 320].entries()) {
        await page.waitForTimeout(delay);
        const frame = `04-reverse-${tag}-f${index + 1}.png`;
        await page.screenshot({ path: resolve(OUT, frame) });
        reverseFrames.push({ frame, ...(await page.evaluate(DIAGNOSTICS)) });
      }
      await page.waitForTimeout(SETTLE_MS);
      const back = await page.evaluate(DIAGNOSTICS);
      await page.screenshot({ path: resolve(OUT, `05-back-${tag}.png`) });
      report.checks.push({ tag, phase: "back", ...back, frames: reverseFrames });

      // Repeated navigation: no duplicate cards, no stale APR, no overflow.
      const cycles = [];
      for (let i = 0; i < 3; i += 1) {
        await page.getByRole("button", { name: /See full receipt/ }).click({ force: true });
        await page.waitForTimeout(SETTLE_MS);
        const forward = await page.evaluate(DIAGNOSTICS);
        await page.getByRole("button", { name: "Edit loan" }).click({ force: true });
        await page.waitForTimeout(SETTLE_MS);
        const reverse = await page.evaluate(DIAGNOSTICS);
        cycles.push({ cycle: i + 1, forward, reverse });
      }
      report.cycles.push({ tag, cycles });

      if (withVideo) {
        const video = page.video();
        if (video) {
          await page.close();
          const path = await video.path();
          const dest = resolve(OUT, `transition-${tag}.webm`);
          const { copyFile } = await import("node:fs/promises");
          await copyFile(path, dest);
          report.video = dest;
        }
      }
      await context.close();
      console.log(`captured ${tag}`);
    }
  }
}

await browser.close();
await writeFile(resolve(OUT, "diagnostics.json"), JSON.stringify(report, null, 2));
console.log(
  JSON.stringify({
    checks: report.checks.length,
    cycles: report.cycles.length * 3,
    consoleErrors: report.consoleErrors.length,
    out: OUT,
  }),
);
