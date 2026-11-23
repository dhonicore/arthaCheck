// Three-pass visual verification for the M2 premium refinement.
// Usage: node scripts/capture-m2-refine.mjs --pass=1 [--base=http://localhost:3000]
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const passArg = process.argv.find((arg) => arg.startsWith("--pass="));
const pass = passArg ? passArg.split("=")[1] : "final";
const baseArg = process.argv.find((arg) => arg.startsWith("--base="));
const base = baseArg ? baseArg.split("=")[1] : "http://localhost:3000";
const OUT_DIR = resolve("artifacts/m2-refine");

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
    await page.waitForTimeout(200);

    const diagnostics = await page.evaluate(() => {
      const figures = [...document.querySelectorAll(".tabular-figures")];
      const interactive = [...document.querySelectorAll("button, input, textarea, [role='button'], a")]
        .filter((el) => !!el.getClientRects().length && getComputedStyle(el).visibility !== "hidden")
        .map((el) => {
          const box = el.getBoundingClientRect();
          return {
            tag: el.tagName.toLowerCase(),
            label: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 40),
            w: Math.round(box.width),
            h: Math.round(box.height),
          };
        });
      const bar = [...document.querySelectorAll('[role="img"]')]
        .map((el) => el.getAttribute("aria-label") || "")
        .filter((label) => label.includes("interest"));
      return {
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        figureStyles: figures.slice(0, 2).map((el) => ({
          family: getComputedStyle(el).fontFamily,
          numeric: getComputedStyle(el).fontVariantNumeric,
        })),
        smallTargets: interactive.filter((i) => i.w > 0 && i.h > 0 && (i.w < 48 || i.h < 48)),
        barLabels: bar,
        firstHeading: document.querySelector("h1")?.textContent?.trim() ?? null,
      };
    });

    const file = resolve(OUT_DIR, `pass${pass}-${name}-${viewport.name}-${viewport.width}.png`);
    await page.screenshot({ path: file, fullPage: true });
    report.checks.push({
      state: name,
      viewport: `${viewport.width}x${viewport.height}`,
      screenshot: file,
      overflow: diagnostics.scrollWidth > diagnostics.clientWidth,
      smallTargets: diagnostics.smallTargets,
      figureStyles: diagnostics.figureStyles,
      barLabels: diagnostics.barLabels,
      firstHeading: diagnostics.firstHeading,
    });
  }
}

const page = await browser.newPage();
await captureState(page, "01-scan-default");
await captureState(page, "02-manual-tab", async (p) => {
  await p.getByRole("tab", { name: "Rough Numbers" }).click();
  await p.waitForTimeout(250);
});
await captureState(page, "03-manual-filled", async (p) => {
  await p.getByRole("tab", { name: "Rough Numbers" }).click();
  await p.fill("#manual-amount", "150000");
  await p.fill("#manual-emi", "7500");
  await p.fill("#manual-tenure", "24");
  await p.fill("#manual-deductions", "5200");
  await p.waitForTimeout(350);
});
await captureState(page, "04-kfs-diff", async (p) => {
  await p.getByRole("tab", { name: "Scan Loan Offer" }).click();
  await p.getByRole("button", { name: /Compare 2 offers side-by-side/i }).click();
  await p.waitForTimeout(350);
});
await captureState(page, "05-scan-paste", async (p) => {
  await p.fill("#offer-paste", "₹1L pre-approved, ₹5,000 EMI for 24m. PAN ABCDE1234F");
  await p.getByRole("button", { name: "Analyze Offer" }).click();
  await p.waitForTimeout(650);
});

await writeFile(resolve(OUT_DIR, `pass${pass}-diagnostics.json`), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
await browser.close();
