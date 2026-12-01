import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const OUT_DIR = resolve("artifacts/trust-pass");
await mkdir(OUT_DIR, { recursive: true });

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
];

const SAMPLE_PASTED_TEXT = [
  "Loan amount Rs.1,00,000, EMI Rs.5,000 for 24 months.",
  "Insurance premium of Rs.4,800 is added to the loan amount.",
  "Penal interest 24% per annum applies on overdue amounts.",
  "Foreclosure charge 4% applies if the loan is closed early.",
  "This loan cannot be cancelled after disbursal.",
].join("\n");

const browser = await chromium.launch({ headless: true });
const report = { base, capturedAt: new Date().toISOString(), checks: [] };

async function check(name, condition, detail) {
  report.checks.push({ name, pass: Boolean(condition), detail });
  if (!condition) throw new Error(`Check failed: ${name}${detail ? ` — ${detail}` : ""}`);
}

async function diagnose(page) {
  return page.evaluate(() => {
    const visible = document.body.cloneNode(true);
    visible.querySelectorAll("script, style, template").forEach((el) => el.remove());
    const text = visible.textContent ?? "";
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
      text,
    };
  });
}

async function shot(page, name, viewport) {
  const path = resolve(OUT_DIR, `${name}-${viewport.name}.png`);
  await page.screenshot({ path, fullPage: true });
  return path;
}

const page = await browser.newPage();
page.setDefaultTimeout(20_000);

for (const viewport of VIEWPORTS) {
  await page.setViewportSize({ width: viewport.width, height: viewport.height });
  await page.goto(`${base}/`, { waitUntil: "networkidle" });
  await page.getByTestId("scan-offer").waitFor();

  const entry = await diagnose(page);
  await check(`entry no horizontal overflow (${viewport.name})`, !entry.overflow);
  await check(
    `entry makes no audit claim before a scan (${viewport.name})`,
    !entry.text.includes("Audit complete") && !entry.text.includes("Official findings"),
  );
  await shot(page, "01-entry", viewport);

  // Hold the audit response so the truthful local checklist is observable.
  await page.route("**/api/backend/audit", async (route) => {
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 1200));
    await route.continue().catch(() => {});
  });

  await page.getByLabel("Or paste the agent pitch").fill(SAMPLE_PASTED_TEXT);
  await page.getByTestId("analyze-offer").click();
  await page.waitForTimeout(250);
  const scanning = await diagnose(page);
  await check(
    `checklist shows step 1 complete and steps 2-3 pending (${viewport.name})`,
    (scanning.text.match(/Pending/g) ?? []).length === 2 &&
      scanning.text.includes("Step 1 is a local check") &&
      !scanning.text.includes("Audit complete"),
    `pending badges: ${(scanning.text.match(/Pending/g) ?? []).length}`,
  );
  await check(
    `scanning disables duplicate actions (${viewport.name})`,
    (await page.getByTestId("analyze-offer").isDisabled()) &&
      (await page.getByTestId("scan-offer").getAttribute("aria-busy")) === "true",
  );
  await check(`scanning no horizontal overflow (${viewport.name})`, !scanning.overflow);
  await shot(page, "02-scan-checklist", viewport);

  await page.getByTestId("verification-card").waitFor({ timeout: 30_000 });
  await page.getByTestId("toggle-findings").click();
  await page.getByText(/RBI Red-Flag Audit|Loan conditions to check/).waitFor({ timeout: 30_000 });
  await page.unroute("**/api/backend/audit");

  const pasted = await diagnose(page);
  await check(`pasted audit no horizontal overflow (${viewport.name})`, !pasted.overflow);
  const flagTitles = await page
    .locator('section[aria-labelledby="red-flags"] h3')
    .allTextContents();
  await check(
    `flag titles are concise, not explanation prefixes (${viewport.name})`,
    flagTitles.length > 0 && flagTitles.every((title) => !title.toLowerCase().includes("semantic review")),
    flagTitles.join(" | "),
  );
  await check(
    `pasted offer offers quote evidence, not a fake PDF (${viewport.name})`,
    pasted.text.includes("View cited clause") && !pasted.text.includes("See in PDF"),
  );
  await check(
    `pasted audit contains cited flags (${viewport.name})`,
    (pasted.text.match(/quoted insurance premium|Foreclosure|Cooling-off/g) ?? []).length > 0,
  );
  await shot(page, "03-audit-pasted", viewport);

  await page.getByRole("button", { name: "View cited clause" }).first().click();
  await page.getByTestId("quote-only-evidence").waitFor();
  await page.waitForTimeout(300);
  const quote = await diagnose(page);
  await check(
    `quote-only viewer has no PDF canvas (${viewport.name})`,
    (await page.locator('[role="dialog"] canvas').count()) === 0,
  );
  await check(
    `quote-only viewer explains the missing document (${viewport.name})`,
    quote.text.includes("No document was attached to this offer"),
  );
  await shot(page, "04-citation-quote-only", viewport);
  await page.getByRole("button", { name: "Close citation" }).click();
  await page.getByRole("dialog").waitFor({ state: "detached" });

  // Fresh page: attach the fictional sample PDF and guard against double submits.
  await page.goto(`${base}/`, { waitUntil: "networkidle" });
  await page.getByTestId("scan-offer").waitFor();
  let auditRequests = 0;
  const countRequest = (request) => {
    if (request.method() === "POST" && request.url().includes("/api/backend/audit")) {
      auditRequests += 1;
    }
  };
  page.on("request", countRequest);
  await page.evaluate(() => {
    const button = [...document.querySelectorAll("button")].find((el) =>
      (el.textContent ?? "").includes("Audit a sample KFS"),
    );
    if (!button) throw new Error("sample audit button missing");
    button.click();
    button.click();
  });
  await page.getByTestId("verification-card").waitFor({ timeout: 30_000 });
  await page.getByTestId("toggle-findings").click();
  await page.getByText(/RBI Red-Flag Audit|Loan conditions to check/).waitFor({ timeout: 30_000 });
  page.off("request", countRequest);
  await check(
    `double click submits one audit (${viewport.name})`,
    auditRequests === 1,
    `requests: ${auditRequests}`,
  );

  const sample = await diagnose(page);
  await check(`sample audit no horizontal overflow (${viewport.name})`, !sample.overflow);
  await check(
    `attached sample offer offers PDF citations (${viewport.name})`,
    sample.text.includes("See in PDF"),
  );
  await shot(page, "05-audit-sample", viewport);

  await page.getByRole("button", { name: "See in PDF" }).first().click();
  await page.getByRole("dialog").waitFor();
  await page.waitForTimeout(1200);
  const viewer = await diagnose(page);
  await check(
    `attached PDF renders a citation page (${viewport.name})`,
    (await page.locator('[role="dialog"] canvas').count()) > 0 && !viewer.text.includes("could not be"),
  );
  await check(
    `viewer names the attached source (${viewport.name})`,
    viewer.text.includes("Sample KFS (fictional)"),
  );
  await shot(page, "06-citation-pdf", viewport);
  await page.getByRole("button", { name: "Close citation" }).click();
  await page.getByRole("dialog").waitFor({ state: "detached" });

  await page.goto(`${base}/budget`, { waitUntil: "networkidle" });
  await page.getByTestId("foir-legend").waitFor();
  const budget = await diagnose(page);
  await check(`budget no horizontal overflow (${viewport.name})`, !budget.overflow);
  await check(
    `FOIR legend matches 40/50 thresholds (${viewport.name})`,
    budget.text.includes("Safe under 40%") &&
      budget.text.includes("Tight 40–50%") &&
      budget.text.includes("Danger over 50%") &&
      !budget.text.includes("20% Safe") &&
      !budget.text.includes("40% Tight") &&
      !budget.text.includes("50%+ Danger"),
  );
  await check(
    `budget shows an honest verification note (${viewport.name})`,
    budget.text.includes("Local calculation — verifying with the Python engine") ||
      budget.text.includes("Figures calculated by the Python engine"),
    budget.text.match(/Local calculation[^.]*|Figures calculated[^.]*/)?.[0],
  );
  await shot(page, "07-budget", viewport);
}

await browser.close();
const failures = report.checks.filter((item) => !item.pass);
console.log(JSON.stringify({ ...report, failures }, null, 2));
if (failures.length) process.exit(1);
