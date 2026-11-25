import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const baseArg = process.argv.find((arg) => arg.startsWith("--base="));
const base = baseArg ? baseArg.split("=")[1] : "http://localhost:3000";
const passArg = process.argv.find((arg) => arg.startsWith("--pass="));
const passes = passArg ? [passArg.split("=")[1]] : ["pass1", "pass2", "pass3"];
const OUT_DIR = resolve("artifacts/m6");
await mkdir(OUT_DIR, { recursive: true });

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
];

const BANNED = [
  "Coming next",
  "Screen 2 arrives in M5",
  "will bounce your EMI",
  "eligible for",
  "you qualify",
  "guaranteed approval",
];

const FULL_QUERY =
  "emi=5000&principal=100000&tenure=24&deductions=5200&apr=23.7&insurance=1800" +
  "&findings=bundled_insurance:potential,cooling_off:confirmed";
const NO_TRIGGER_QUERY = "emi=5000&principal=150000&tenure=24&deductions=0&apr=10";
const SAVE_INSTEAD_QUERY =
  "emi=5000&principal=80000&tenure=24&deductions=1200&apr=18&findings=bundled_insurance:potential";

const browser = await chromium.launch({ headless: true });
const report = { base, capturedAt: new Date().toISOString(), checks: [] };
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

async function capture(name, pass, viewport) {
  const file = resolve(OUT_DIR, `${pass}-${name}-${viewport.name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  return file;
}

async function diagnostics() {
  return page.evaluate((banned) => {
    const text = document.body.textContent ?? "";
    const interactive = [
      ...document.querySelectorAll("button, a, input, [role='button'], [role='switch']"),
    ]
      .filter((el) => !!el.getClientRects().length)
      .map((el) => {
        const box = el.getBoundingClientRect();
        return {
          label: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 48),
          w: Math.round(box.width),
          h: Math.round(box.height),
        };
      });
    const q = (id) => document.querySelector(`[data-testid="${id}"]`);
    return {
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      smallTargets: interactive.filter((i) => i.w > 0 && i.h > 0 && (i.w < 48 || i.h < 48)),
      bannedFound: banned.filter((word) => text.includes(word)),
      negotiation: !!q("negotiation-card"),
      negotiationHasFigures: text.includes("₹1,00,000") && text.includes("₹5,200") && text.includes("₹1,800"),
      saveInstead: !!q("save-instead-card"),
      saveInsteadText: (q("save-instead-card")?.textContent ?? "").trim().slice(0, 140),
      govtMatcher: !!q("govt-matcher"),
      govtCollapsed: !!q("govt-matcher-collapsed"),
      whatsappHref: document.querySelector('[data-testid="negotiation-card"] a')?.getAttribute("href")?.slice(0, 40) ?? null,
      schemeRows: [...document.querySelectorAll('[data-testid^="scheme-row-"]')].map((el) =>
        el.getAttribute("data-testid"),
      ),
      hasYesNoToggles: !!q("govt-new-activity") && !!q("govt-official-document"),
      familyVerdict: !!q("family-verdict-card"),
      shareStatus: (q("share-verdict")?.parentElement?.querySelector("p[aria-live]")?.textContent ?? "").trim(),
      hasTranscript: !!q("audio-transcript"),
      salaryShown: /₹40,000|₹24,000|₹3,000|Monthly Take-Home Salary|₹40,000 \/ mo/.test(
        (q("family-verdict-card")?.textContent ?? ""),
      ),
    };
  }, BANNED);
}

async function load(query) {
  await page.goto(`${base}/budget?${query}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(350);
}

for (const pass of passes) {
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });

    // 01 — all trigger paths from the loan audit and cashflow state.
    await load(FULL_QUERY);
    const s1 = await capture("01-contextual-actions", pass, viewport);
    const d1 = await diagnostics();

    // 02 — Business / Shop purpose opens the two screening answers and four schemes.
    await page.getByTestId("govt-purpose-business").click();
    await page.waitForTimeout(400);
    const s2 = await capture("02-business-comparison", pass, viewport);
    const d2 = await diagnostics();

    // 03 — Personal collapses the government card.
    await page.getByTestId("govt-purpose-personal").click();
    await page.waitForTimeout(300);
    const s3 = await capture("03-personal-collapsed", pass, viewport);
    const d3 = await diagnostics();

    // 04 — Home Repair routes PMAY-U 2.0 with a published 4% subsidy.
    await load(FULL_QUERY);
    await page.getByTestId("govt-purpose-home").click();
    await page.waitForTimeout(400);
    const s4 = await capture("04-home-comparison", pass, viewport);
    const d4 = await diagnostics();

    // 05 — Audio transcript and share-image status (no network TTS configured).
    await page.getByTestId("audio-hi").click();
    await page.getByTestId("share-verdict").click();
    await page.waitForTimeout(700);
    const s5 = await capture("05-audio-and-share", pass, viewport);
    const d5 = await diagnostics();

    // 06 — No trigger: fees absent, APR under 15%, FOIR safe, loan over ₹1L.
    await load(NO_TRIGGER_QUERY);
    const s6 = await capture("06-no-trigger", pass, viewport);
    const d6 = await diagnostics();

    // 07 — Sub-₹1L loan activates the save-instead counterfactual.
    await load(SAVE_INSTEAD_QUERY);
    const s7 = await capture("07-save-instead", pass, viewport);
    const d7 = await diagnostics();

    report.checks.push(
      { pass, viewport: `${viewport.width}x${viewport.height}`, state: "01-contextual-actions", screenshot: s1, ...d1 },
      { pass, viewport: `${viewport.width}x${viewport.height}`, state: "02-business-comparison", screenshot: s2, ...d2 },
      { pass, viewport: `${viewport.width}x${viewport.height}`, state: "03-personal-collapsed", screenshot: s3, ...d3 },
      { pass, viewport: `${viewport.width}x${viewport.height}`, state: "04-home-comparison", screenshot: s4, ...d4 },
      { pass, viewport: `${viewport.width}x${viewport.height}`, state: "05-audio-and-share", screenshot: s5, ...d5 },
      { pass, viewport: `${viewport.width}x${viewport.height}`, state: "06-no-trigger", screenshot: s6, ...d6 },
      { pass, viewport: `${viewport.width}x${viewport.height}`, state: "07-save-instead", screenshot: s7, ...d7 },
    );
  }
}

const summary = {
  total: report.checks.length,
  overflow: report.checks.filter((c) => c.overflow).length,
  smallTargets: report.checks.reduce((sum, c) => sum + c.smallTargets.length, 0),
  banned: report.checks.reduce((sum, c) => sum + c.bannedFound.length, 0),
  salaryLeaks: report.checks.filter((c) => c.salaryShown).length,
};
await writeFile(resolve(OUT_DIR, `diagnostics-${passes.join("-")}.json`), `${JSON.stringify({ ...report, summary }, null, 2)}\n`);
console.log(JSON.stringify(summary, null, 2));
await browser.close();
