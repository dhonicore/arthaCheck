import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const OUT = resolve("artifacts/brand-intro");
await mkdir(OUT, { recursive: true });
const base = process.env.BASE_URL ?? "http://127.0.0.1:3006";

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));

await page.goto(base, { waitUntil: "domcontentloaded" });
// Wait for hydration: the splash mounts once the intro effect runs.
await page.waitForFunction(
  () => !!document.querySelector('[data-testid="brand-intro-splash"]'),
  { timeout: 30_000 },
);
const t0 = Date.now();

async function snap(name) {
  const elapsed = Date.now() - t0;
  await page.screenshot({ path: resolve(OUT, name) });
  const state = await page.evaluate(() => ({
    overlay: !!document.querySelector('[data-testid="brand-intro-overlay"]'),
    splash: !!document.querySelector('[data-testid="brand-intro-splash"]'),
    target: !!document.querySelector('[data-testid="brand-intro-target"]'),
    overlayOpacity: document.querySelector('[data-testid="brand-intro-overlay"]')
      ? getComputedStyle(
          document.querySelector('[data-testid="brand-intro-overlay"]'),
        ).opacity
      : "n/a",
  }));
  console.log(`${name} t=+${elapsed}ms`, JSON.stringify(state));
  return state;
}

// Phase plan (t0 = splash start): entrance 0-400, hold to 900,
// flight 900-1650, reveal 1650-2000, settled by ~2100.
await page.waitForTimeout(200);
await snap("01-entrance-200ms.png");
await page.waitForTimeout(400);
await snap("02-hold-600ms.png");
await page.waitForTimeout(500);
await snap("03-flight-1100ms.png");
await page.waitForTimeout(400);
await snap("04-flight-1500ms.png");
// Landing alignment: capture the shared-element target while mounted.
const targetBox = await page.evaluate(() => {
  const el = document.querySelector('[data-testid="brand-intro-target"]');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
});
console.log("reveal targetBox", JSON.stringify(targetBox));
await page.waitForTimeout(300);
await snap("05-reveal-1800ms.png");
await page.waitForTimeout(600);
const settled = await snap("06-settled-2400ms.png");

// Exact navbar alignment: settled lockup box must match the resting header slot.
const navBox = await page.evaluate(() => {
  const header = document.querySelector("header");
  const brand = [...(header?.querySelectorAll("div") ?? [])].find((d) =>
    d.textContent?.includes("ArthaCheck"),
  );
  const lockup = brand?.querySelector("svg")?.parentElement ?? brand;
  if (!lockup) return null;
  const r = lockup.getBoundingClientRect();
  return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
});
console.log("settled navBox", JSON.stringify(navBox));

// Landing offset check: flight target vs settled slot must coincide.
if (targetBox && navBox) {
  const dx = Math.abs(targetBox.x - navBox.x);
  const dy = Math.abs(targetBox.y - navBox.y);
  console.log(`alignment delta dx=${dx}px dy=${dy}px`, dx <= 4 && dy <= 4 ? "ALIGNED" : "MISALIGNED");
}
console.log("page errors:", errors.length ? errors.join(" | ") : "none");

// Mobile: settled state, no overflow.
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const mp = await mctx.newPage();
await mp.goto(base, { waitUntil: "domcontentloaded" });
await mp.waitForFunction(
  () =>
    !document.querySelector('[data-testid="brand-intro-overlay"]') &&
    !!document.querySelector("header"),
  { timeout: 30_000 },
);
await mp.screenshot({ path: resolve(OUT, "07-settled-390.png") });
const overflow = await mp.evaluate(
  () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
);
console.log("mobile overflow:", overflow);
await mctx.close();

await browser.close();
console.log("done", OUT);
