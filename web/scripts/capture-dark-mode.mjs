/**
 * Visual + accessibility verification for ArthaCheck light/dark themes.
 * Captures every major screen at 1440px and 390px in both themes and records
 * theme persistence, overflow, touch targets, contrast and console errors.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const base = process.argv.find((arg) => arg.startsWith("--base="))?.split("=")[1] ?? "http://localhost:3000";
const reduceAll = process.argv.includes("--reduce");
const OUT = resolve(reduceAll ? "artifacts/dark-mode-pass1" : "artifacts/dark-mode");
await mkdir(OUT, { recursive: true });

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
];
const THEMES = ["light", "dark"];

const STATES = [
  { name: "01-entry", url: "/" },
  { name: "02-manual", url: "/?edit=1" },
  {
    name: "03-receipt",
    url: "/",
    setup: async (page) => {
      await page.getByRole("button", { name: "Try a sample offer" }).click({ force: true });
      await page.waitForTimeout(300);
      await page.getByRole("button", { name: /See full receipt/ }).click({ force: true });
      await page.waitForTimeout(600);
    },
  },
  {
    name: "04-diff",
    url: "/",
    setup: async (page) => {
      await page.getByRole("button", { name: /Compare two offers/ }).click({ force: true });
      await page.waitForTimeout(500);
    },
  },
  {
    name: "05-audit",
    url: "/",
    setup: async (page) => {
      await page.getByRole("button", { name: "Audit a sample KFS" }).click({ force: true });
      await page.waitForTimeout(2500);
    },
  },
  {
    name: "06-budget",
    url: "/budget?emi=5000&principal=100000&tenure=24&deductions=5200",
  },
  { name: "07-tokens", url: "/tokens" },
];

const browser = await chromium.launch({ headless: true });
const report = { base, capturedAt: new Date().toISOString(), checks: [], consoleErrors: [] };

async function fresh(theme, viewport, reducedMotion = reduceAll ? "reduce" : "no-preference") {
  const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, reducedMotion });
  await context.addInitScript((value) => {
    try {
      localStorage.setItem("arthacheck-theme", value);
    } catch {
      /* storage can be denied; the inline bootstrap still defaults to light */
    }
  }, theme);
  const page = await context.newPage();
  page.on("console", (message) => {
    if (message.type() === "error" || /hydrat/i.test(message.text())) {
      report.consoleErrors.push({ theme, viewport: viewport.name, text: message.text().slice(0, 300) });
    }
  });
  return { context, page };
}

const DIAGNOSTICS = () => {
  const parse = (value) => {
    const match = /rgba?\(([^)]+)\)/.exec(value ?? "");
    if (!match) return null;
    const parts = match[1].split(",").map((part) => Number.parseFloat(part.trim()));
    return [parts[0], parts[1], parts[2], parts.length > 3 ? parts[3] : 1];
  };
  const composite = (fg, bg) => {
    const alpha = fg[3];
    return [0, 1, 2].map((i) => fg[i] * alpha + bg[i] * (1 - alpha));
  };
  const backgroundOf = (element) => {
    const chain = [];
    for (let node = element; node; node = node.parentElement) chain.unshift(node);
    let bg = [255, 255, 255, 1];
    for (const node of chain) {
      const value = parse(getComputedStyle(node).backgroundColor);
      if (value && value[3] > 0) bg = [...composite(value, bg), 1];
    }
    return bg;
  };
  const luminance = (rgb) => {
    const channel = (c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
  };
  const ratio = (a, b) => {
    const l1 = luminance(a);
    const l2 = luminance(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  const interactive = [...document.querySelectorAll("button, a, input, textarea, [role='button'], [role='tab'], [role='switch']")]
    .filter((el) => !!el.getClientRects().length && !el.closest("[hidden]"))
    .map((el) => {
      const box = el.getBoundingClientRect();
      return { label: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 36), w: Math.round(box.width), h: Math.round(box.height) };
    });

  const contrast = [];
  const nodes = document.querySelectorAll("p, span, h1, h2, h3, h4, dt, dd, button, a, label, li, summary");
  for (const el of nodes) {
    const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(" ").trim();
    if (!text || el.closest("[aria-hidden='true']") || el.closest("svg")) continue;
    const style = getComputedStyle(el);
    if (style.visibility === "hidden" || style.display === "none" || Number(style.opacity) === 0) continue;
    const foreground = parse(style.color);
    if (!foreground) continue;
    const value = ratio(composite(foreground, backgroundOf(el)), backgroundOf(el));
    const size = Number.parseFloat(style.fontSize);
    const weight = Number.parseInt(style.fontWeight, 10) || 400;
    const large = size >= 24 || (size >= 18.66 && weight >= 700);
    const minimum = large ? 3 : 4.5;
    if (value < minimum) contrast.push({ text: text.slice(0, 48), ratio: Number(value.toFixed(2)), minimum });
  }

  const toggle = [...document.querySelectorAll("button")].find((b) => /Switch to (dark|light) mode/.test(b.getAttribute("aria-label") ?? ""));
  const toggleBox = toggle?.getBoundingClientRect();

  return {
    theme: document.documentElement.dataset.theme ?? "unset",
    stored: (() => { try { return localStorage.getItem("arthacheck-theme"); } catch { return null; } })(),
    overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    smallTargets: interactive.filter((item) => item.w > 0 && item.h > 0 && (item.w < 48 || item.h < 48)),
    contrastFailures: contrast.slice(0, 12),
    contrastFailureCount: contrast.length,
    figures: [...document.querySelectorAll(".tabular-figures")].slice(0, 6).map((el) => ({
      text: (el.textContent ?? "").trim().slice(0, 40),
      numeric: getComputedStyle(el).fontVariantNumeric,
    })),
    toggle: toggle ? { label: toggle.getAttribute("aria-label"), pressed: toggle.getAttribute("aria-pressed"), w: Math.round(toggleBox.width), h: Math.round(toggleBox.height) } : null,
  };
};

for (const state of STATES) {
  for (const theme of THEMES) {
    for (const viewport of VIEWPORTS) {
      const { context, page } = await fresh(theme, viewport);
      await page.goto(`${base}${state.url}`, { waitUntil: "networkidle" });
      if (state.setup) await state.setup(page);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(350);

      const diagnostics = await page.evaluate(DIAGNOSTICS);
      const file = resolve(OUT, `${state.name}-${theme}-${viewport.name}.png`);
      await page.screenshot({ path: file, fullPage: true });

      // Reload to prove the preference survives a fresh document.
      await page.reload({ waitUntil: "networkidle" });
      const persisted = await page.evaluate(() => document.documentElement.dataset.theme ?? "unset");

      report.checks.push({ state: state.name, theme, viewport: viewport.name, screenshot: file, persisted, ...diagnostics });
      await context.close();
    }
  }
}

// Interaction + reduced-motion check on the primary screen.
for (const theme of THEMES) {
  for (const motion of ["no-preference", "reduce"]) {
    const { context, page } = await fresh(theme, VIEWPORTS[0], motion);
    await page.goto(base, { waitUntil: "networkidle" });
    const before = await page.evaluate(() => document.documentElement.dataset.theme);
    await page.getByRole("button", { name: /Switch to/ }).click({ force: true });
    await page.waitForTimeout(300);
    const after = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, stored: localStorage.getItem("arthacheck-theme") }));
    report.checks.push({ state: "08-toggle-interaction", theme, viewport: "desktop", motion, before, after });
    await context.close();
  }
}

await writeFile(resolve(OUT, "diagnostics.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({ screens: report.checks.length, consoleErrors: report.consoleErrors.length, contrastFailures: report.checks.reduce((sum, c) => sum + (c.contrastFailureCount ?? 0), 0) }));
await browser.close();
