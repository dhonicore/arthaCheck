// Sticky-header regression check for KFS Diff.
// Captures viewport-accurate screenshots (not stitched full-page) at each
// interaction step and records header DOM geometry.
// Usage: node scripts/verify-kfs-diff-header.mjs [--base=http://localhost:3000]
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const baseArg = process.argv.find((arg) => arg.startsWith("--base="));
const base = baseArg ? baseArg.split("=")[1] : "http://localhost:3000";
const OUT_DIR = resolve("artifacts/m2-header-check");
await mkdir(OUT_DIR, { recursive: true });

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
];

const browser = await chromium.launch({ headless: true });
const report = { base, capturedAt: new Date().toISOString(), checks: [] };

async function record(page, viewport, step, { scroll = 0, fullPage = false } = {}) {
  await page.waitForTimeout(150);
  if (scroll > 0) {
    await page.evaluate((y) => window.scrollTo(0, y), scroll);
    await page.waitForTimeout(150);
  }
  const geometry = await page.evaluate(() => {
    const headers = [...document.querySelectorAll("header")];
    const rect = headers[0]?.getBoundingClientRect();
    const wordmarks = [...document.querySelectorAll("span")]
      .filter((el) => el.children.length === 0 && el.textContent?.trim() === "ArthaCheck")
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), left: Math.round(r.left) };
      });
    return {
      scrollY: Math.round(window.scrollY),
      headerCount: headers.length,
      headerPosition: headers[0] ? getComputedStyle(headers[0]).position : null,
      headerTop: rect ? Math.round(rect.top) : null,
      headerBottom: rect ? Math.round(rect.bottom) : null,
      wordmarks,
      visibleRegions: [...document.querySelectorAll('[role="region"]')]
        .filter((el) => !!el.getClientRects().length)
        .map((el) => el.id),
    };
  });

  const suffix = fullPage ? "fullpage" : "viewport";
  const file = resolve(OUT_DIR, `${step}-${viewport.name}-${viewport.width}-${suffix}.png`);
  await page.screenshot({ path: file, fullPage });
  report.checks.push({ step, viewport: `${viewport.width}x${viewport.height}`, mode: suffix, screenshot: file, ...geometry });
}

for (const viewport of VIEWPORTS) {
  const page = await browser.newPage({
    viewport: { width: viewport.width, height: viewport.height },
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${base}/`, { waitUntil: "networkidle" });

  await record(page, viewport, "01-initial-load");
  await page.getByRole("button", { name: /Rough Numbers|Enter manually/ }).click();
  await record(page, viewport, "02-tab-rough-numbers");
  await page.getByRole("button", { name: /Scan Loan Offer|Paste a message/ }).click();
  await record(page, viewport, "03-tab-scan");
  await page.getByRole("button", { name: /Compare (2 offers side-by-side|two loans)/i }).click();
  await record(page, viewport, "04-diff-open");
  await page.getByRole("button", { name: "Offer A" }).click();
  await record(page, viewport, "05-offer-a-expanded");
  await page.getByRole("button", { name: "Offer A" }).click();
  await page.getByRole("button", { name: "Offer B" }).click();
  await record(page, viewport, "06-offer-b-expanded");
  await page.getByRole("button", { name: "Offer B" }).click();

  // Scroll with comparison open, both editors collapsed.
  await record(page, viewport, "07-diff-scrolled-300", { scroll: 300 });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await record(page, viewport, "08-diff-scrolled-bottom");

  // Deliberately reproduce the old capture condition: full-page screenshot
  // while the page is scrolled. This is where the duplicated header appeared.
  await page.evaluate(() => window.scrollTo(0, 300));
  await record(page, viewport, "09-scrolled-fullpage-artifact", { fullPage: true });

  await page.close();
}

await writeFile(resolve(OUT_DIR, "diagnostics.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
await browser.close();
