// Visual verification for the targeted M2 corrections.
// Usage: node scripts/capture-m2-corrections.mjs --pass=1 [--base=http://localhost:3000]
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const passArg = process.argv.find((arg) => arg.startsWith("--pass="));
const pass = passArg ? passArg.split("=")[1] : "final";
const baseArg = process.argv.find((arg) => arg.startsWith("--base="));
const base = baseArg ? baseArg.split("=")[1] : "http://localhost:3000";
const OUT_DIR = resolve("artifacts/m2-corrections");
await mkdir(OUT_DIR, { recursive: true });

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
];

const browser = await chromium.launch({ headless: true });
const report = { pass, base, capturedAt: new Date().toISOString(), checks: [] };

async function captureState(page, name, setup) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto(`${base}/`, { waitUntil: "networkidle" });
    if (setup) await setup(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(200);

    const diagnostics = await page.evaluate(() => {
      const interactive = [...document.querySelectorAll("button, input, textarea, [role='button'], a")]
        .filter((el) => !!el.getClientRects().length && !el.closest("[hidden]"))
        .map((el) => {
          const box = el.getBoundingClientRect();
          return {
            label: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 36),
            w: Math.round(box.width),
            h: Math.round(box.height),
          };
        });
      const colors = {};
      for (const row of document.querySelectorAll("tbody tr")) {
        const label = row.querySelector("th")?.textContent?.trim();
        if (!label) continue;
        const cells = row.querySelectorAll("td");
        colors[label] = [...cells].map((cell) => getComputedStyle(cell).color);
      }
      return {
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        smallTargets: interactive.filter((i) => i.w > 0 && i.h > 0 && (i.w < 48 || i.h < 48)),
        pillLabel: document.querySelector("[title]")?.getAttribute("aria-label") ?? null,
        comparisonColors: colors,
        visibleRegions: [...document.querySelectorAll('[role="region"]')]
          .filter((el) => !!el.getClientRects().length)
          .map((el) => el.id),
        networkNote: document.body.textContent?.includes("no upload or extraction request") ?? false,
      };
    });

    const file = resolve(OUT_DIR, `pass${pass}-${name}-${viewport.name}-${viewport.width}.png`);
    await page.screenshot({ path: file, fullPage: true });
    report.checks.push({ state: name, viewport: `${viewport.width}x${viewport.height}`, screenshot: file, ...diagnostics });
  }
}

const page = await browser.newPage();
const openDiff = async (p) => {
  await p.getByRole("tab", { name: "Scan Loan Offer" }).click();
  await p.getByRole("button", { name: /Compare 2 offers side-by-side/i }).click();
  await p.waitForTimeout(250);
};

await captureState(page, "01-scan-default");
await captureState(page, "02-scan-paste", async (p) => {
  await p.fill("#offer-paste", "₹1L pre-approved, ₹5,000 EMI for 24m. PAN ABCDE1234F");
  await p.getByRole("button", { name: "Analyze Offer" }).click();
  await p.waitForTimeout(650);
});
await captureState(page, "03-kfs-diff", openDiff);
await captureState(page, "04-kfs-diff-open-a", async (p) => {
  await openDiff(p);
  await p.getByRole("button", { name: "Offer A" }).click();
  await p.waitForTimeout(250);
});
await captureState(page, "05-kfs-diff-open-b", async (p) => {
  await openDiff(p);
  await p.getByRole("button", { name: "Offer B" }).click();
  await p.waitForTimeout(250);
});
await captureState(page, "06-kfs-diff-matched-terms", async (p) => {
  await openDiff(p);
  await p.getByRole("button", { name: "Offer B" }).click();
  await p.locator("#offer-b-panel").getByRole("textbox", { name: "Loan Amount" }).fill("100000");
  await p.locator("#offer-b-panel").getByRole("textbox", { name: "Tenure in Months" }).fill("24");
  await p.waitForTimeout(250);
});

await writeFile(resolve(OUT_DIR, `pass${pass}-diagnostics.json`), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
await browser.close();
