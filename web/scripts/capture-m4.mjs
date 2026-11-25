import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const baseArg = process.argv.find((arg) => arg.startsWith("--base="));
const base = baseArg ? baseArg.split("=")[1] : "http://localhost:3000";
const OUT_DIR = resolve("artifacts/m4");
await mkdir(OUT_DIR, { recursive: true });

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
];
const PASSES = ["pass1", "pass2", "pass3"];
const CHECKLIST = [
  "Stripping PAN, Aadhaar & account numbers locally",
  "Extracting fee structure & APR schedule",
  "Auditing against RBI KFS borrower protections",
];
const BANNED = [
  "emerald",
  "renderTaskRef",
  "Cannot use the same canvas",
  "No document was read in this step",
  "Nothing is inferred from a document",
];

const browser = await chromium.launch({ headless: true });
const report = { base, capturedAt: new Date().toISOString(), checks: [] };
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

async function capture(name, pass, viewport) {
  const file = resolve(OUT_DIR, `${pass}-${name}-${viewport.name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  return file;
}

async function diagnostics() {
  return page.evaluate(
    ({ banned, checklist }) => {
      const text = document.body.textContent ?? "";
      const interactive = [...document.querySelectorAll("button, a, [role='button']")]
        .filter((el) => !!el.getClientRects().length)
        .map((el) => {
          const box = el.getBoundingClientRect();
          return {
            label: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 40),
            w: Math.round(box.width),
            h: Math.round(box.height),
          };
        });
      return {
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        smallTargets: interactive.filter((i) => i.w > 0 && i.h > 0 && (i.w < 48 || i.h < 48)),
        bannedFound: banned.filter((word) => text.includes(word)),
        checklistInOrder: checklist.every((step, index) => {
          const at = text.indexOf(step);
          return at >= 0 && (index === 0 || at > text.indexOf(checklist[index - 1]));
        }),
        flags: (text.match(/Confirmed mismatch|Potential — verify/g) ?? []).length,
        citations: (text.match(/RBI\/202[3-5]-/g) ?? []).length,
        ruleChecks: (text.match(/Mismatch|Verify|No flag/g) ?? []).length,
        highlight: !!document.querySelector('[role="dialog"] div[style*="left:"]'),
        budgetUrl: location.pathname === "/budget" ? location.search : null,
      };
    },
    { banned: BANNED, checklist: CHECKLIST },
  );
}

for (const pass of PASSES) {
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto(`${base}/?m4-${pass}=${viewport.name}`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Audit a sample KFS" }).click();
    await page.waitForTimeout(200);
    await page.getByText(CHECKLIST[0]).scrollIntoViewIfNeeded();
    const checklistShot = await capture("checklist", pass, viewport);
    const checklistState = await diagnostics();

    await page.waitForTimeout(1200);
    const auditShot = await capture("audit", pass, viewport);
    const auditState = await diagnostics();

    await page.getByRole("button", { name: "See in PDF" }).first().click();
    await page.waitForTimeout(800);
    const citationShot = await capture("citation", pass, viewport);
    const citationState = await diagnostics();

    await page.locator('[role="dialog"]').getByLabel("Close PDF citation").click();
    await page.locator("button:visible").filter({ hasText: "Check If My Monthly Budget" }).first().click();
    await page.waitForTimeout(500);
    const budgetShot = await capture("budget-context", pass, viewport);
    const budgetState = await diagnostics();

    report.checks.push(
      { pass, viewport: `${viewport.width}x${viewport.height}`, state: "checklist", screenshot: checklistShot, ...checklistState },
      { pass, viewport: `${viewport.width}x${viewport.height}`, state: "audit", screenshot: auditShot, ...auditState },
      { pass, viewport: `${viewport.width}x${viewport.height}`, state: "citation", screenshot: citationShot, ...citationState },
      { pass, viewport: `${viewport.width}x${viewport.height}`, state: "budget-context", screenshot: budgetShot, ...budgetState },
    );
  }
}

await writeFile(resolve(OUT_DIR, "diagnostics.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
await browser.close();
