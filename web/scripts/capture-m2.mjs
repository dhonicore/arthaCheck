// Playwright visual verification for M2 — Screen 1 entry paths.
// Usage: node scripts/capture-m2.mjs [--base=http://localhost:3000]
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const baseArg = process.argv.find((arg) => arg.startsWith("--base="));
const base = baseArg ? baseArg.split("=")[1] : "http://localhost:3000";

const OUT_DIR = resolve("artifacts/m2");
await mkdir(OUT_DIR, { recursive: true });

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
];

const browser = await chromium.launch({ headless: true });
const report = { base, capturedAt: new Date().toISOString(), checks: [] };

async function captureState(page, name, setup) {
  await page.emulateMedia({ reducedMotion: "reduce" });

  for (const viewport of VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto(`${base}/`, { waitUntil: "networkidle" });
    if (setup) await setup(page);
    await page.waitForTimeout(200);

    const diagnostics = await page.evaluate(() => {
      const figures = [...document.querySelectorAll(".tabular-figures")];
      const interactive = [...document.querySelectorAll("button, input, textarea, [role='slider'], a, [role='button']")]
        .filter((el) => !!el.getClientRects().length)
        .map((el) => {
          const box = el.getBoundingClientRect();
          return {
            tag: el.tagName.toLowerCase(),
            label: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 40),
            w: Math.round(box.width),
            h: Math.round(box.height),
          };
        });
      const tabs = [...document.querySelectorAll("[role='tab']")].map((el) => ({
        text: (el.textContent || "").trim(),
        selected: el.getAttribute("aria-selected"),
        h: Math.round(el.getBoundingClientRect().height),
      }));
      return {
        title: document.title,
        bodyFont: getComputedStyle(document.body).fontFamily,
        bodyBackground: getComputedStyle(document.body).backgroundColor,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        figureCount: figures.length,
        figureStyles: figures.slice(0, 3).map((el) => ({
          family: getComputedStyle(el).fontFamily,
          numeric: getComputedStyle(el).fontVariantNumeric,
        })),
        tabs,
        interactive,
      };
    });

    const file = resolve(OUT_DIR, `${name}-${viewport.name}-${viewport.width}.png`);
    await page.screenshot({ path: file, fullPage: true });

    const overflow = diagnostics.scrollWidth > diagnostics.clientWidth;
    const tooSmall = diagnostics.interactive.filter(
      (item) => item.w > 0 && item.h > 0 && (item.w < 48 || item.h < 48)
    );
    report.checks.push({
      state: name,
      viewport: `${viewport.width}x${viewport.height}`,
      screenshot: file,
      overflow,
      tabs: diagnostics.tabs,
      bodyFont: diagnostics.bodyFont,
      bodyBackground: diagnostics.bodyBackground,
      figureCount: diagnostics.figureCount,
      figureStyles: diagnostics.figureStyles,
      smallTargets: tooSmall,
    });
  }
}

const page = await browser.newPage();

await captureState(page, "01-scan-default");
await captureState(page, "02-manual-tab", async (p) => {
  await p.getByRole("tab", { name: "Rough Numbers" }).click();
  await p.waitForTimeout(300);
});
await captureState(page, "03-manual-filled", async (p) => {
  await p.getByRole("tab", { name: "Rough Numbers" }).click();
  await p.fill("#manual-amount", "150000");
  await p.fill("#manual-emi", "7500");
  await p.fill("#manual-tenure", "24");
  await p.fill("#manual-deductions", "5200");
  await p.waitForTimeout(400);
});
await captureState(page, "04-kfs-diff", async (p) => {
  await p.getByRole("tab", { name: "Scan Loan Offer" }).click();
  await p.getByRole("button", { name: /Compare 2 offers side-by-side/i }).click();
  await p.waitForTimeout(400);
});
await captureState(page, "05-scan-paste", async (p) => {
  await p.fill("#offer-paste", "₹1L pre-approved, ₹5,000 EMI for 24m. PAN ABCDE1234F");
  await p.getByRole("button", { name: "Analyze Offer" }).click();
  await p.waitForTimeout(700);
});

await writeFile(resolve(OUT_DIR, "diagnostics.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
await browser.close();
