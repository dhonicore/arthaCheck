// Three-pass visual verification for M3 — Loan Truth Receipt.
// Usage: node scripts/capture-m3.mjs --pass=1 [--base=http://localhost:3000]
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const passArg = process.argv.find((arg) => arg.startsWith("--pass="));
const pass = passArg ? passArg.split("=")[1] : "final";
const baseArg = process.argv.find((arg) => arg.startsWith("--base="));
const base = baseArg ? baseArg.split("=")[1] : "http://localhost:3000";
const OUT_DIR = resolve("artifacts/m3");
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
      const bar = [...document.querySelectorAll('[role="img"]')]
        .map((el) => el.getAttribute("aria-label") || "")
        .find((label) => label.includes("Cash credited"));
      const text = document.body.textContent ?? "";
      const segments = bar
        ? [...document.querySelectorAll('[role="img"] > div')].map((el) =>
            Math.round(parseFloat(getComputedStyle(el).width))
          )
        : [];
      return {
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        smallTargets: interactive.filter((i) => i.w > 0 && i.h > 0 && (i.w < 48 || i.h < 48)),
        barLabel: bar ?? null,
        segments,
        hasTapToVerify: text.includes("Tap to verify"),
        hasBadge: text.includes("Above advertised"),
        hasBlockedNotice: text.includes("Confirm each highlighted amount"),
        hasEntryBar: text.includes("Edit loan"),
        figures: [...document.querySelectorAll(".tabular-figures")]
          .slice(0, 6)
          .map((el) => (el.textContent || "").trim()),
      };
    });

    const file = resolve(OUT_DIR, `pass${pass}-${name}-${viewport.name}-${viewport.width}.png`);
    await page.screenshot({ path: file, fullPage: true });
    report.checks.push({ state: name, viewport: `${viewport.width}x${viewport.height}`, screenshot: file, ...diagnostics });
  }
}

const page = await browser.newPage();
const openReceipt = async (p) => {
  await p.getByRole("tab", { name: "Rough Numbers" }).click();
  await p.fill("#manual-deductions", "5200");
  await p.getByRole("button", { name: /See loan truth/i }).click();
  await p.waitForTimeout(250);
};

await captureState(page, "01-entry", async (p) => {
  await p.getByRole("tab", { name: "Rough Numbers" }).click();
  await p.fill("#manual-deductions", "5200");
});
await captureState(page, "02-receipt", openReceipt);
await captureState(page, "03-itemised", async (p) => {
  await openReceipt(p);
  await p.getByRole("button", { name: /Itemise upfront deductions/i }).click();
  await p.waitForTimeout(200);
});
await captureState(page, "04-verify-blocked", async (p) => {
  await openReceipt(p);
  await p.getByRole("button", { name: /Itemise upfront deductions/i }).click();
  await p.getByRole("button", { name: /Mark amounts as from my KFS/i }).click();
  await p.waitForTimeout(200);
});
await captureState(page, "05-verified", async (p) => {
  await openReceipt(p);
  await p.getByRole("button", { name: /Itemise upfront deductions/i }).click();
  await p.getByRole("button", { name: /Mark amounts as from my KFS/i }).click();
  const verifyButtons = p.getByRole("button", { name: "Tap to verify" });
  for (let i = 0; i < 4; i += 1) await verifyButtons.first().click();
  await p.waitForTimeout(250);
});
await captureState(page, "06-deductions-exceed-principal", async (p) => {
  await p.getByRole("tab", { name: "Rough Numbers" }).click();
  await p.fill("#manual-deductions", "150000");
  await p.getByRole("button", { name: /See loan truth/i }).click();
  await p.waitForTimeout(250);
});
await captureState(page, "07-edit-return", async (p) => {
  await openReceipt(p);
  await p.getByRole("button", { name: "Edit loan" }).click();
  await p.waitForTimeout(200);
});

await writeFile(resolve(OUT_DIR, `pass${pass}-diagnostics.json`), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
await browser.close();
