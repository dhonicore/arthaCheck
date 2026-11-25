import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const baseArg = process.argv.find((arg) => arg.startsWith("--base="));
const base = baseArg ? baseArg.split("=")[1] : "http://localhost:3000";
const OUT_DIR = resolve("artifacts/ui-redesign");
await mkdir(OUT_DIR, { recursive: true });

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
];

const BANNED = [
  "emerald",
  "No document was read in this step",
  "Nothing is inferred from a document",
];

const browser = await chromium.launch({ headless: true });
const report = { base, capturedAt: new Date().toISOString(), checks: [] };
const page = await browser.newPage();

async function captureState(name, setup, options = {}) {
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto(`${base}/`, { waitUntil: "networkidle" });
    if (setup) await setup(page);
    if (options.scrollToEnd) await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    else await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(500);

    const diagnostics = await page.evaluate((banned) => {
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
      const text = document.body.textContent ?? "";
      return {
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        smallTargets: interactive.filter((i) => i.w > 0 && i.h > 0 && (i.w < 48 || i.h < 48)),
        bannedFound: banned.filter((word) => text.includes(word)),
        figures: [...document.querySelectorAll(".tabular-figures")]
          .slice(0, 8)
          .map((el) => (el.textContent || "").trim()),
        hasSampleBadge: text.includes("Sample values"),
        hasComingNext: text.includes("Coming next"),
      };
    }, BANNED);

    const suffix = options.viewportOnly ? `${viewport.name}-viewport` : `${viewport.name}`;
    const file = resolve(OUT_DIR, `${name}-${suffix}.png`);
    await page.screenshot({ path: file, fullPage: !options.viewportOnly });
    report.checks.push({
      state: name,
      viewport: `${viewport.width}x${viewport.height}`,
      screenshot: file,
      ...diagnostics,
    });
  }
}

const openManual = async (p) => {
  await p.getByRole("tab", { name: "Rough numbers" }).click();
};
const loadSample = async (p) => {
  await p.getByRole("button", { name: "Try a sample offer" }).click();
  await p.waitForTimeout(300);
};
const openReceipt = async (p) => {
  await loadSample(p);
  await p.getByRole("button", { name: /See full receipt/ }).click();
  await p.waitForTimeout(700);
};

await captureState("01-entry");
await captureState("02-manual-empty", openManual);
await captureState("03-manual-filled", loadSample);
await captureState("04-manual-error", async (p) => {
  await loadSample(p);
  await p.locator("#manual-emi").fill("0");
});
await captureState("05-receipt", openReceipt);
await captureState("06-receipt-breakdown", async (p) => {
  await openReceipt(p);
  await p.getByRole("button", { name: /See the breakdown/ }).click();
  await p.waitForTimeout(300);
});
await captureState("07-compare", async (p) => {
  await p.getByRole("button", { name: /Compare two offers/ }).click();
  await p.waitForTimeout(400);
});
await captureState("08-mobile-result-bar", loadSample, {
  viewportOnly: true,
  scrollToEnd: false,
});

await writeFile(resolve(OUT_DIR, "diagnostics.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
await browser.close();
