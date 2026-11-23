// Playwright visual verification for M1.
// Usage: node scripts/capture.mjs --pass=1 [--base=http://127.0.0.1:3000]
// Screenshots + diagnostics are written to artifacts/m1/.
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const passArg = process.argv.find((arg) => arg.startsWith("--pass="));
const pass = passArg ? passArg.split("=")[1] : "final";
const baseArg = process.argv.find((arg) => arg.startsWith("--base="));
const base = baseArg ? baseArg.split("=")[1] : "http://127.0.0.1:3000";

const OUT_DIR = resolve("artifacts/m1");
await mkdir(OUT_DIR, { recursive: true });

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
];
const ROUTES = [
  { name: "shell", path: "/" },
  { name: "tokens", path: "/tokens" },
];

const browser = await chromium.launch({ headless: true });
const report = { pass, base, capturedAt: new Date().toISOString(), checks: [] };

for (const route of ROUTES) {
  for (const viewport of VIEWPORTS) {
    const page = await browser.newPage({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: 1,
    });
    const consoleErrors = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (error) => consoleErrors.push(String(error)));

    const url = `${base}${route.path}`;
    await page.goto(url, { waitUntil: "networkidle" });

    const diagnostics = await page.evaluate(() => {
      const figures = [...document.querySelectorAll(".tabular-figures")];
      const interactive = [...document.querySelectorAll("button, input, [role='slider'], a")]
        .filter((el) => !!el.getClientRects().length)
        .map((el) => {
          const box = el.getBoundingClientRect();
          return { tag: el.tagName.toLowerCase(), label: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 40), w: Math.round(box.width), h: Math.round(box.height) };
        });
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
        interactive,
      };
    });

    const file = resolve(OUT_DIR, `pass${pass}-${route.name}-${viewport.name}-${viewport.width}.png`);
    await page.screenshot({ path: file, fullPage: true });

    const overflow = diagnostics.scrollWidth > diagnostics.clientWidth;
    const tooSmall = diagnostics.interactive.filter((item) => item.w > 0 && item.h > 0 && (item.w < 48 || item.h < 48));
    report.checks.push({
      route: route.name,
      viewport: `${viewport.width}x${viewport.height}`,
      screenshot: file,
      overflow,
      bodyFont: diagnostics.bodyFont,
      bodyBackground: diagnostics.bodyBackground,
      figureCount: diagnostics.figureCount,
      figureStyles: diagnostics.figureStyles,
      smallTargets: tooSmall,
      consoleErrors,
    });
    await page.close();
  }
}

await writeFile(resolve(OUT_DIR, `pass${pass}-diagnostics.json`), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
await browser.close();
