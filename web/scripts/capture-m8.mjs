import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const base = process.argv.find((arg) => arg.startsWith("--base="))?.split("=")[1] ?? "http://localhost:3000";
const passArg = process.argv.find((arg) => arg.startsWith("--pass="));
const passes = passArg ? [passArg.split("=")[1]] : ["pass1", "pass2", "pass3"];
const OUT = resolve("artifacts/m8");
const SCAN = resolve("artifacts/m8/fixture-scan.png");
const SAMPLE_PDF = resolve("public/sample-kfs.pdf");
const PII_TEXT =
  "PAN: ABCDE1234F Sanctioned amount: Rs.1,00,000. Monthly EMI: Rs.5,000. Tenure: 24 months. " +
  "Processing fee: Rs.5,200. Insurance: Optional credit-life insurance of Rs.4,800 is added to the loan amount. " +
  "Validity: 2 working days.";
const BANNED = ["eligible for", "guaranteed approval", "you qualify", "Coming next", "will bounce your EMI"];
await mkdir(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true });
const report = { base, capturedAt: new Date().toISOString(), checks: [] };

async function diagnostics(page, networkBodies) {
  return page.evaluate(
    ({ banned, bodies }) => {
      const text = document.body.textContent ?? "";
      const interactive = [...document.querySelectorAll("button, a, input, [role='button'], [role='switch']")]
        .filter((el) => !!el.getClientRects().length)
        .map((el) => {
          const box = el.getBoundingClientRect();
          return { label: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 40), w: Math.round(box.width), h: Math.round(box.height) };
        });
      const test = (id) => document.querySelector(`[data-testid="${id}"]`);
      return {
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        smallTargets: interactive.filter((i) => i.w > 0 && i.h > 0 && (i.w < 48 || i.h < 48)),
        bannedFound: banned.filter((word) => text.includes(word)),
        engineNote: (test("finance-engine-note")?.textContent ?? "").trim(),
        aiStatus: (test("ai-status")?.textContent ?? "").trim(),
        verificationFields: document.querySelectorAll('[id^="verify-"]').length,
        flags: [...document.querySelectorAll("article")].filter((el) => el.textContent?.includes("Rupee impact")).length,
        dialog: !!document.querySelector('[role="dialog"]'),
        dialogImage: !!document.querySelector('[role="dialog"] img, [role="dialog"] [role="img"]'),
        dialogHighlight: !!document.querySelector('[role="dialog"] div[aria-hidden="true"].border-ink\\/40'),
        rawPiiInNetwork: bodies.some((body) => body.includes("ABCDE1234F") || body.includes("1234 5678 9012") || body.includes("98765 43210")),
      };
    },
    { banned: BANNED, bodies: networkBodies },
  );
}

async function capture(page, pass, name, viewport, networkBodies) {
  const file = resolve(OUT, `${pass}-${name}-${viewport.name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  return { screenshot: file, ...(await diagnostics(page, networkBodies)) };
}

async function openFreshPage(viewport, networkBodies) {
  const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } });
  const page = await context.newPage();
  page.on("request", (request) => {
    if (request.url().includes("/api/backend/")) networkBodies.push(request.postData() ?? "");
  });
  return { context, page };
}

async function waitForAudit(page, timeout = 45_000) {
  await page.getByTestId("ai-status").waitFor({ state: "visible", timeout });
}

for (const pass of passes) {
  for (const viewport of [
    { name: "desktop", width: 1440, height: 900 },
    { name: "mobile", width: 390, height: 844 },
  ]) {
    // 01 — manual path, authoritative Python finance.
    {
      const bodies = [];
      const { context, page } = await openFreshPage(viewport, bodies);
      await page.goto(`${base}/?edit=1&emi=5000&principal=100000&tenure=24&deductions=5200`, { waitUntil: "networkidle" });
      await page.waitForTimeout(600);
      report.checks.push({ pass, viewport: viewport.name, state: "01-manual-engine", ...(await capture(page, pass, "01-manual-engine", viewport, bodies)) });
      await context.close();
    }

    // 02/03 — pasted text with PII, confidence verification, then confirmed math.
    {
      const bodies = [];
      const { context, page } = await openFreshPage(viewport, bodies);
      await page.goto(base, { waitUntil: "networkidle" });
      await page.locator("#offer-paste").fill(PII_TEXT);
      await page.getByRole("button", { name: "Analyze offer" }).click();
      await waitForAudit(page);
      await page.waitForTimeout(400);
      report.checks.push({ pass, viewport: viewport.name, state: "02-paste-audit", ...(await capture(page, pass, "02-paste-audit", viewport, bodies)) });

      const names = await page.locator('input[id^="verify-"]').evaluateAll((nodes) => nodes.map((n) => n.id.replace("verify-", "")));
      for (const name of names) await page.locator(`#verify-${name}`).fill(name === "tenure" ? "24" : name === "principal" ? "100000" : name === "emi" ? "5000" : name === "deductions" ? "5200" : name === "processing_fee" ? "5200" : name === "bundled_insurance" ? "4800" : name === "advertised_rate" ? "14" : "0");
      await page.getByTestId("confirm-extracted-fields").click();
      await page.waitForTimeout(700);
      report.checks.push({ pass, viewport: viewport.name, state: "03-confirmed-math", ...(await capture(page, pass, "03-confirmed-math", viewport, bodies)) });
      await context.close();
    }

    // 04/05 — digital PDF + precise citation box.
    {
      const bodies = [];
      const { context, page } = await openFreshPage(viewport, bodies);
      await page.goto(base, { waitUntil: "networkidle" });
      await page.locator("#offer-upload").setInputFiles(SAMPLE_PDF);
      await waitForAudit(page);
      await page.waitForTimeout(400);
      report.checks.push({ pass, viewport: viewport.name, state: "04-digital-pdf-audit", ...(await capture(page, pass, "04-digital-pdf-audit", viewport, bodies)) });
      await page.getByRole("button", { name: "See in PDF" }).first().click();
      await page.waitForTimeout(900);
      report.checks.push({ pass, viewport: viewport.name, state: "05-digital-citation", ...(await capture(page, pass, "05-digital-citation", viewport, bodies)) });
      await context.close();
    }

    // 06/07 — scanned image: local OCR + redaction + OCR-coordinate highlight.
    {
      const bodies = [];
      const { context, page } = await openFreshPage(viewport, bodies);
      await page.goto(base, { waitUntil: "networkidle" });
      await page.locator("#offer-upload").setInputFiles(SCAN);
      await waitForAudit(page, 60_000);
      await page.waitForTimeout(400);
      report.checks.push({ pass, viewport: viewport.name, state: "06-redacted-scan-audit", ...(await capture(page, pass, "06-redacted-scan-audit", viewport, bodies)) });
      await page.getByRole("button", { name: "See in PDF" }).first().click();
      await page.waitForTimeout(1800);
      report.checks.push({ pass, viewport: viewport.name, state: "07-scan-citation", ...(await capture(page, pass, "07-scan-citation", viewport, bodies)) });
      await context.close();
    }

    // 08 — Screen 2 receives the merged audit context.
    {
      const bodies = [];
      const { context, page } = await openFreshPage(viewport, bodies);
      await page.goto(`${base}/budget?emi=5000&principal=100000&tenure=24&deductions=5200&apr=23.7`, { waitUntil: "networkidle" });
      await page.waitForTimeout(700);
      report.checks.push({ pass, viewport: viewport.name, state: "08-screen2-finance", ...(await capture(page, pass, "08-screen2-finance", viewport, bodies)) });
      await context.close();
    }

    // 09 — backend failure is honest, not silently simulated.
    {
      const bodies = [];
      const { context, page } = await openFreshPage(viewport, bodies);
      await page.route("**/api/backend/**", (route) => route.abort());
      await page.goto(`${base}/?edit=1&emi=5000&principal=100000&tenure=24&deductions=5200`, { waitUntil: "networkidle" });
      await page.waitForTimeout(500);
      report.checks.push({ pass, viewport: viewport.name, state: "09-backend-unavailable", ...(await capture(page, pass, "09-backend-unavailable", viewport, bodies)) });
      await context.close();
    }
  }
}

const summary = {
  total: report.checks.length,
  overflow: report.checks.filter((c) => c.overflow).length,
  smallTargets: report.checks.reduce((sum, c) => sum + c.smallTargets.length, 0),
  banned: report.checks.reduce((sum, c) => sum + c.bannedFound.length, 0),
  rawPiiLeaks: report.checks.filter((c) => c.rawPiiInNetwork).length,
  backendStates: report.checks.filter((c) => c.engineNote.includes("Python engine")).length,
  scanHighlightStates: report.checks.filter((c) => c.state.startsWith("07-") && c.dialogImage && c.dialogHighlight).length,
};
await writeFile(resolve(OUT, `diagnostics-${passes.join("-")}.json`), `${JSON.stringify({ ...report, summary }, null, 2)}\n`);
console.log(JSON.stringify(summary, null, 2));
await browser.close();
