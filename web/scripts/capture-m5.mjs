import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const baseArg = process.argv.find((arg) => arg.startsWith("--base="));
const base = baseArg ? baseArg.split("=")[1] : "http://localhost:3000";
const OUT_DIR = resolve("artifacts/m5");
await mkdir(OUT_DIR, { recursive: true });

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
];
const PASSES = ["pass1", "pass2", "pass3"];
const BANNED = [
  "emerald",
  "Screen 2 arrives in M5",
  "No document was read in this step",
  "Nothing is inferred from a document",
];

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
          label: (
            el.textContent ||
            el.getAttribute("aria-label") ||
            el.getAttribute("id") ||
            ""
          )
            .trim()
            .slice(0, 40),
          w: Math.round(box.width),
          h: Math.round(box.height),
        };
      });

    const shockCard = document.querySelector('[data-testid="survival-card-shock"]');
    const shockWarning = document.querySelector('[data-testid="shock-cibil-warning"]');
    const foirPill = document.querySelector('[data-testid="foir-status-pill"]');
    const sandbox = document.querySelector('[data-testid="stress-sandbox"]');

    return {
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      smallTargets: interactive.filter((i) => i.w > 0 && i.h > 0 && (i.w < 48 || i.h < 48)),
      bannedFound: banned.filter((word) => text.includes(word)),
      inputCount: document.querySelectorAll("input").length,
      hasSwitch: !!document.querySelector('[role="switch"]'),
      foirLabel: (foirPill?.textContent ?? "").trim(),
      foirZone: foirPill?.getAttribute("data-zone") ?? null,
      plannedText: (
        document.querySelector('[data-testid="survival-card-planned"]')?.textContent ?? ""
      ).trim(),
      realText: (
        document.querySelector('[data-testid="survival-card-real"]')?.textContent ?? ""
      ).trim(),
      shockText: (shockCard?.textContent ?? "").trim(),
      shockBg: shockCard ? getComputedStyle(shockCard).backgroundColor : null,
      shockWarningColor: shockWarning ? getComputedStyle(shockWarning).color : null,
      hapticCount: Number(sandbox?.getAttribute("data-haptic-count") ?? "0"),
    };
  }, BANNED);
}

for (const pass of PASSES) {
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto(
      `${base}/budget?emi=5000&principal=100000&tenure=24&deductions=5200&apr=23.7&pass=${pass}`,
      { waitUntil: "networkidle" },
    );
    await page.waitForTimeout(300);

    // State 1: Default (Savings excluded by default, FOIR 20% Safe Zone)
    const defaultShot = await capture("01-default", pass, viewport);
    const defaultDiag = await diagnostics();

    // State 2: Include Planned Savings (₹4,000/mo) toggled ON -> exact spec golden vector (₹4,000 / ₹400 / -₹4,600)
    await page.getByRole("switch").click();
    await page.waitForTimeout(450);
    const savingsShot = await capture("02-savings-included", pass, viewport);
    const savingsDiag = await diagnostics();

    // State 3: FOIR Tight Buffer (45% of salary -> Existing EMIs ₹13,000 + New ₹5,000 = ₹18,000 / ₹40,000)
    await page.locator("#pocket-existing-emis").fill("13000");
    await page.waitForTimeout(450);
    const tightShot = await capture("03-foir-tight-45", pass, viewport);
    const tightDiag = await diagnostics();

    // State 4: FOIR Danger Zone (55% of salary -> Existing EMIs ₹17,000 + New ₹5,000 = ₹22,000 / ₹40,000)
    await page.locator("#pocket-existing-emis").fill("17000");
    await page.waitForTimeout(450);
    const dangerShot = await capture("04-foir-danger-55", pass, viewport);
    const dangerDiag = await diagnostics();

    // State 5: Reset Existing EMIs to ₹3,000, click Medical ₹5k preset (pushes Real-World Month positive +₹400 -> negative -₹4,600 and fires haptic!) & switch to 10% Pay Drop mode
    await page.locator("#pocket-existing-emis").fill("3000");
    await page.waitForTimeout(250);
    await page.getByRole("button", { name: "Medical ₹5k" }).click();
    await page.getByRole("button", { name: "10% Pay Drop" }).click();
    await page.waitForTimeout(450);
    const stressShot = await capture("05-stress-sandbox", pass, viewport);
    const stressDiag = await diagnostics();

    report.checks.push(
      {
        pass,
        viewport: `${viewport.width}x${viewport.height}`,
        state: "01-default",
        screenshot: defaultShot,
        ...defaultDiag,
      },
      {
        pass,
        viewport: `${viewport.width}x${viewport.height}`,
        state: "02-savings-included",
        screenshot: savingsShot,
        ...savingsDiag,
      },
      {
        pass,
        viewport: `${viewport.width}x${viewport.height}`,
        state: "03-foir-tight-45",
        screenshot: tightShot,
        ...tightDiag,
      },
      {
        pass,
        viewport: `${viewport.width}x${viewport.height}`,
        state: "04-foir-danger-55",
        screenshot: dangerShot,
        ...dangerDiag,
      },
      {
        pass,
        viewport: `${viewport.width}x${viewport.height}`,
        state: "05-stress-sandbox",
        screenshot: stressShot,
        ...stressDiag,
      },
    );
  }
}

await writeFile(resolve(OUT_DIR, "diagnostics.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
await browser.close();
