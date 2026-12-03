import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

/**
 * Deterministic browser regression for the KFS journey.
 *
 * Every document/paste scenario intercepts `/api/backend/audit*` with a
 * committed fixture — no live Gemini call is made or claimed. One final
 * desktop smoke test exercises the real FastAPI backend with the committed
 * sample PDF and reports honestly if that service is not running.
 *
 * Run from `web/`: `node scripts/verify-document-intelligence.mjs`
 */
const base = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = resolve("artifacts/document-intelligence");
await mkdir(OUT, { recursive: true });

const fixture = JSON.parse(await readFile("src/lib/__fixtures__/audit-response.json", "utf8"));
const SAMPLE_PDF = resolve("public/sample-kfs.pdf");
const PASTED_TEXT = [
  "Sanctioned amount: Rs.1,00,000. Monthly EMI: Rs.5,000. Tenor: 24 months.",
  "Insurance: Optional credit-life insurance of Rs.4,800 is added to the loan amount.",
  "The loan cannot be cancelled after disbursement.",
].join("\n");

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
];

const report = {
  base,
  fixtureNotice: fixture._notice,
  checks: [],
  scenarios: [],
  screenshots: [],
  liveBackend: null,
};

function check(name, condition, detail) {
  report.checks.push({ name, pass: Boolean(condition), detail });
  if (!condition) throw new Error(`Check failed: ${name}${detail ? ` — ${detail}` : ""}`);
}

async function diagnose(page) {
  return page.evaluate(() => {
    const visible = document.body.cloneNode(true);
    visible.querySelectorAll("script, style, template").forEach((el) => el.remove());
    return {
      overflow:
        document.documentElement.scrollWidth > document.documentElement.clientWidth,
      text: visible.textContent ?? "",
      smallTargets: [...document.querySelectorAll("button, a, [role='button']")]
        .filter((el) => el.getClientRects().length)
        .map((el) => ({
          label: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 32),
          w: Math.round(el.getBoundingClientRect().width),
          h: Math.round(el.getBoundingClientRect().height),
        }))
        .filter((item) => item.w > 0 && item.h > 0 && (item.w < 48 || item.h < 48)),
    };
  });
}

async function shot(page, name) {
  await page.waitForTimeout(250);
  const path = resolve(OUT, `${name}.png`);
  await page.screenshot({ path, fullPage: true });
  report.screenshots.push(path);
}

async function sessionState(page) {
  return page.evaluate(() => {
    // `arthacheck.check.latest` is a pointer, not a session; skip it.
    const key = Object.keys(sessionStorage).find(
      (k) => k.startsWith("arthacheck.check.") && k !== "arthacheck.check.latest",
    );
    if (!key) return null;
    try {
      const value = JSON.parse(sessionStorage.getItem(key));
      return value && typeof value === "object" && value.id ? { key, value } : null;
    } catch {
      return null;
    }
  });
}

function confirmEcho(payload) {
  const required = ["principal", "emi", "tenure"];
  const needs = required.filter((name) => {
    const field = payload.fields[name];
    return !field || field.value === null || field.value <= 0 || field.confidence === "verify";
  });
  return {
    ...payload.previous,
    fields: payload.fields,
    needs_verification: needs,
    math_ready: needs.length === 0,
    finance: null,
  };
}

async function installFixtureRoutes(page, { auditResponse, failConfirmOnce = false, missingEmi = false }) {
  let confirmCalls = 0;
  await page.route("**/api/backend/audit", async (route) => {
    const response = structuredClone(auditResponse);
    if (missingEmi) {
      response.fields.emi = { ...response.fields.emi, value: null, confidence: "verify" };
      response.needs_verification = [...new Set([...(response.needs_verification ?? []), "emi"])];
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(response),
    });
  });
  await page.route("**/api/backend/audit/confirm", async (route) => {
    confirmCalls += 1;
    if (failConfirmOnce && confirmCalls === 1) {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ detail: "The confirmation service is temporarily unavailable." }),
      });
      return;
    }
    const payload = route.request().postDataJSON();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(confirmEcho(payload)),
    });
  });
}

async function openPaste(page) {
  await page.goto(base, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Paste a message/i }).click();
  await page.locator("#offer-paste").fill(PASTED_TEXT);
  await page.getByTestId("analyze-offer").click();
  await page.getByTestId("verification-card").waitFor({ timeout: 60_000 });
}

async function openUpload(page) {
  await page.goto(base, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Upload a document/i }).click();
  await page.locator("#offer-upload").setInputFiles(SAMPLE_PDF);
  await page.getByTestId("verification-card").waitFor({ timeout: 60_000 });
}

async function expectCostWithApr(page, label) {
  await page.waitForURL(/\/check\/[^/]+\/cost/, { timeout: 60_000 });
  await page.locator("h1").filter({ hasText: "extra for" }).waitFor({ timeout: 60_000 });
  await page.locator("#true-apr-heading").waitFor();
  const text = await page.locator("body").innerText();
  check(`${label}: cost verdict rendered`, /extra for/.test(text));
  check(`${label}: True APR card revealed`, text.includes("True APR"));
  check(`${label}: confirmation workspace left behind`, !text.includes("Check what we read"));
  return text;
}

const browser = await chromium.launch({ headless: true });

async function runScenario(name, viewport, fn) {
  const page = await browser.newPage();
  page.setDefaultTimeout(30_000);
  await page.setViewportSize({ width: viewport.width, height: viewport.height });
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 300)));
  page.on("console", (message) => {
    // An intentionally failed request is asserted through the UI, not treated
    // as an unexpected page error.
    if (message.type() === "error" && !message.text().includes("Failed to load resource")) {
      errors.push(message.text().slice(0, 300));
    }
  });
  try {
    await fn(page);
    check(`${name}: no page errors`, errors.length === 0, errors.join(" | "));
    report.scenarios.push({ name, viewport: viewport.name, pass: true });
  } catch (error) {
    report.scenarios.push({
      name,
      viewport: viewport.name,
      pass: false,
      detail: String(error).slice(0, 500),
    });
    await shot(page, `error-${name}-${viewport.name}`).catch(() => {});
  } finally {
    await page.close();
  }
}

for (const viewport of VIEWPORTS) {
  const tag = viewport.name;

  // A. Paste → missing required → needs_info → correction → cost.
  await runScenario("paste-missing-info", viewport, async (page) => {
    await installFixtureRoutes(page, { auditResponse: fixture.pasted, missingEmi: true });
    await openPaste(page);
    check(
      `paste ${tag}: review starts in editing state`,
      (await page.getByTestId("verification-card").getAttribute("data-confirmation-state")) ===
        "editing",
    );
    const before = await diagnose(page);
    check(`paste ${tag}: review has no horizontal overflow`, !before.overflow);
    await shot(page, `01-paste-review-${tag}`);

    await page.getByTestId("confirm-extracted-fields").click();
    const alert = page.locator('[data-testid="verification-card"] [role="alert"]');
    await alert.waitFor();
    const alertText = (await alert.innerText()).replace(/\s+/g, " ");
    check(`paste ${tag}: missing EMI blocks confirmation`, alertText.includes("Monthly EMI"), alertText);
    check(`paste ${tag}: stays on review after needs_info`, page.url() === `${base}/`);
    await shot(page, `02-paste-needs-info-${tag}`);

    await page.getByTestId("field-input-emi").fill("5000");
    await page.getByTestId("confirm-extracted-fields").click();
    await expectCostWithApr(page, `paste ${tag}`);
    const session = await sessionState(page);
    check(`paste ${tag}: session confirmed`, session?.value?.confirmed === true);
    check(`paste ${tag}: entry method preserved`, session?.value?.entryMethod === "paste");
    check(
      `paste ${tag}: confirmed snapshot matches loan`,
      session?.value?.confirmedLoan?.emi === session?.value?.loan?.emi,
    );
    const after = await diagnose(page);
    check(`paste ${tag}: cost has no horizontal overflow`, !after.overflow);
    await shot(page, `03-paste-cost-${tag}`);

    await page.reload({ waitUntil: "networkidle" });
    await page.locator("h1").filter({ hasText: "extra for" }).waitFor({ timeout: 30_000 });
    check(`paste ${tag}: result survives refresh`, (await page.locator("body").innerText()).includes("True APR"));
  });

  // B. Upload → review → confirm → cost; refresh keeps the confirmed result.
  await runScenario("upload-confirm", viewport, async (page) => {
    await installFixtureRoutes(page, { auditResponse: fixture.document });
    await openUpload(page);
    check(
      `upload ${tag}: confident fields shown`,
      (await page.getByTestId("field-state-principal").innerText()).trim() === "Confident",
    );
    const review = await diagnose(page);
    check(`upload ${tag}: review has no horizontal overflow`, !review.overflow);
    await shot(page, `04-upload-review-${tag}`);

    const before = await sessionState(page);
    check(`upload ${tag}: extraction alone is not confirmation`, before?.value?.confirmed === false);
    check(`upload ${tag}: entry method is upload`, before?.value?.entryMethod === "upload");

    await page.getByTestId("confirm-extracted-fields").click();
    await expectCostWithApr(page, `upload ${tag}`);
    const session = await sessionState(page);
    check(`upload ${tag}: session confirmed`, session?.value?.confirmed === true);
    check(
      `upload ${tag}: confirmation status success`,
      session?.value?.confirmation?.status === "success",
    );
    await shot(page, `05-upload-cost-${tag}`);

    // Scrolled state: the sticky mobile CTA must not cover the receipt.
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(350);
    const bottom = await diagnose(page);
    check(`upload ${tag}: bottom of result has no horizontal overflow`, !bottom.overflow);
    await shot(page, `05b-upload-cost-bottom-${tag}`);

    // The conditions entry point carries the real finding count, and moving
    // between routes preserves the confirmed result.
    await page.evaluate(() => window.scrollTo(0, 420));
    await page.waitForTimeout(350);
    const conditionsLink = page
      .locator("a:visible")
      .filter({ hasText: /Review .*(condition|finding)/ })
      .first();
    await conditionsLink.click();
    await page.waitForURL(/\/risks/, { timeout: 30_000 });
    await page.getByText(/before you sign/).first().waitFor();
    check(
      `upload ${tag}: conditions count reaches the risks route`,
      (await page.locator("body").innerText()).includes("4 rule-based findings"),
    );
    const risks = await diagnose(page);
    check(`upload ${tag}: risks has no horizontal overflow`, !risks.overflow);
    await shot(page, `12-risks-${tag}`);

    // Sticky next-step must never cover content: hidden on first paint, and
    // the last finding card stays fully above the bar once it appears.
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(400);
    check(
      `upload ${tag}: sticky hidden on first paint`,
      !(await page.locator('div.fixed a:visible:has-text("Next: check affordability")').count()),
    );
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(600);
    const stickyOverlap = await page.evaluate(() => {
      const bar = [...document.querySelectorAll("div.fixed a")]
        .map((a) => a.getBoundingClientRect())
        .find((r) => r.height > 0 && r.bottom > window.innerHeight - 120);
      if (!bar) return { bar: false, overlapped: 0 };
      const cards = [...document.querySelectorAll("article")].map((c) =>
        c.getBoundingClientRect(),
      );
      return {
        bar: true,
        overlapped: cards.filter((r) => r.bottom > bar.top + 4 && r.top < bar.bottom - 4).length,
      };
    });
    check(
      `upload ${tag}: sticky never covers finding cards`,
      stickyOverlap.overlapped === 0,
      JSON.stringify(stickyOverlap),
    );
    await shot(page, `12b-risks-bottom-${tag}`);
    await page.goBack();
    await page.waitForURL(/\/cost/, { timeout: 30_000 });
    await page.locator("h1").filter({ hasText: "extra for" }).waitFor();
    check(`upload ${tag}: confirmed result survives route navigation`, true);

    await page.reload({ waitUntil: "networkidle" });
    await page.locator("h1").filter({ hasText: "extra for" }).waitFor({ timeout: 30_000 });
    const cost = await diagnose(page);
    check(`upload ${tag}: cost has no horizontal overflow`, !cost.overflow);
    check(`upload ${tag}: result survives refresh`, cost.text.includes("True APR"));
  });

  // C. Manual entry → same canonical cost result.
  await runScenario("manual-entry", viewport, async (page) => {
    await page.goto(base, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Type 3 numbers/i }).click();
    const panel = page.locator("#intent-panel-numbers");
    check(
      `manual ${tag}: cost CTA stays disabled without figures`,
      await page.getByTestId("entry-see-cost").isDisabled(),
    );
    await panel.getByLabel("Loan amount").fill("100000");
    await panel.getByLabel("Monthly EMI").fill("5000");
    await panel.getByLabel("Months").fill("24");
    await page.getByTestId("entry-see-cost").click();
    await expectCostWithApr(page, `manual ${tag}`);
    const session = await sessionState(page);
    check(`manual ${tag}: entry method is numbers`, session?.value?.entryMethod === "numbers");
    check(`manual ${tag}: manual entry is confirmed by the CTA`, session?.value?.confirmed === true);
    await shot(page, `06-manual-cost-${tag}`);
  });
}

// D. Backend failure → observable error → retry succeeds (desktop).
await runScenario("confirm-error-retry", VIEWPORTS[0], async (page) => {
  await installFixtureRoutes(page, {
    auditResponse: fixture.pasted,
    failConfirmOnce: true,
  });
  await openPaste(page);
  await page.getByTestId("confirm-extracted-fields").click();
  const status = page.locator('[data-testid="confirmation-status"]');
  await status.waitFor();
  // The status passes through "Saving…" before the failed confirm resolves;
  // wait for the terminal error state instead of sampling mid-flight.
  await page.waitForFunction(
    () =>
      document
        .querySelector('[data-testid="confirmation-status"]')
        ?.textContent?.includes("temporarily unavailable") ?? false,
    { timeout: 30000 },
  );
  const text = (await status.innerText()).replace(/\s+/g, " ");
  check("retry: error is observable", text.includes("temporarily unavailable"), text);
  check("retry: stays on review", page.url() === `${base}/`);
  check(
    "retry: action becomes retryable",
    (await page.getByTestId("confirm-extracted-fields").innerText()).includes("Try confirmation again"),
  );
  await shot(page, "07-confirm-error-desktop");

  await page.getByTestId("confirm-extracted-fields").click();
  await expectCostWithApr(page, "retry desktop");
  await shot(page, "08-confirm-retry-cost-desktop");
});

// D2. Audit extraction failure is observable and retryable (desktop).
await runScenario("audit-error-retry", VIEWPORTS[0], async (page) => {
  let auditCalls = 0;
  await page.route("**/api/backend/audit", async (route) => {
    auditCalls += 1;
    if (auditCalls === 1) {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ detail: "The audit service could not read this offer." }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(fixture.pasted),
    });
  });
  await page.route("**/api/backend/audit/confirm", async (route) => {
    const payload = route.request().postDataJSON();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(confirmEcho(payload)),
    });
  });

  await page.goto(base, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Paste a message/i }).click();
  await page.locator("#offer-paste").fill(PASTED_TEXT);
  await page.getByTestId("analyze-offer").click();
  const alert = page.locator('main [role="alert"]').first();
  await alert.waitFor();
  const text = (await alert.innerText()).replace(/\s+/g, " ");
  check("audit retry: extraction failure is observable", text.includes("could not read"), text);
  check(
    "audit retry: no review is shown for a failed extraction",
    (await page.getByTestId("verification-card").count()) === 0,
  );
  await shot(page, "07b-audit-error-desktop");

  await page.getByTestId("analyze-offer").click();
  await page.getByTestId("verification-card").waitFor({ timeout: 60_000 });
  await page.getByTestId("confirm-extracted-fields").click();
  await expectCostWithApr(page, "audit retry desktop");
});

// E. Edit after confirmation invalidates the stale result; cost integrates
//    verification and reveals APR in place after re-confirmation.
await runScenario("stale-invalidation", VIEWPORTS[0], async (page) => {
  await installFixtureRoutes(page, { auditResponse: fixture.document });
  await openUpload(page);
  await page.getByTestId("confirm-extracted-fields").click();
  await expectCostWithApr(page, "stale desktop");
  const costUrl = page.url();

  await page.getByRole("button", { name: "Edit figures" }).click();
  await page.waitForURL(/\/\?edit-check=/, { timeout: 30_000 });
  await page.locator("#intent-panel-numbers").getByLabel("Loan amount").fill("120000");
  await page.waitForFunction(() => {
    const key = Object.keys(sessionStorage).find(
      (k) => k.startsWith("arthacheck.check.") && k !== "arthacheck.check.latest",
    );
    if (!key) return false;
    const value = JSON.parse(sessionStorage.getItem(key));
    return value.confirmed === false && value.confirmedLoan === null;
  });
  check("stale: editing invalidates confirmation", true);

  await page.goto(costUrl, { waitUntil: "networkidle" });
  await page.getByText("One tap from your true cost.").waitFor();
  check(
    "stale: old APR is not reused",
    !(await page.locator("h1").filter({ hasText: "extra for" }).count()),
  );
  check(
    "stale: integrated review prefills the edited figure",
    (await page.getByTestId("field-input-principal").inputValue()) === "120000",
  );
  const placeholder = await page.locator("body").innerText();
  check(
    "stale: APR placeholder explains what confirmation unlocks",
    placeholder.includes("Confirm the three required figures to unlock your True APR"),
  );
  await shot(page, "09-cost-integrated-verification-desktop");

  await page.getByTestId("confirm-extracted-fields").click();
  await page.locator("h1").filter({ hasText: "extra for" }).waitFor({ timeout: 60_000 });
  check("stale: re-confirmation reveals APR in place", page.url() === costUrl);
  check(
    "stale: verdict uses the edited principal",
    (await page.locator("body").innerText()).includes("₹1,20,000"),
  );
  await shot(page, "10-cost-reconfirmed-desktop");
});

// F. Real-backend document smoke (desktop only). Honest skip if unavailable.
await runScenario("live-backend-document-smoke", VIEWPORTS[0], async (page) => {
  const health = await page.request.get(`${base}/api/backend/health`).catch(() => null);
  if (!health || !health.ok()) {
    report.liveBackend = { status: "blocked", detail: "FastAPI health endpoint unavailable" };
    return;
  }
  await openUpload(page);
  await page.getByTestId("confirm-extracted-fields").click();
  await expectCostWithApr(page, "live backend");
  const session = await sessionState(page);
  report.liveBackend = {
    status: "pass",
    entryMethod: session?.value?.entryMethod,
    confirmed: session?.value?.confirmed,
    deductions: session?.value?.loan?.deductions,
  };
  await shot(page, "11-live-backend-cost-desktop");
});

await browser.close();

const failures = report.checks.filter((item) => !item.pass);
const failedScenarios = report.scenarios.filter((item) => !item.pass);
report.failures = failures;
report.failedScenarios = failedScenarios;
await writeFile(resolve(OUT, "report.json"), JSON.stringify(report, null, 2));
console.log(
  JSON.stringify(
    {
      checks: report.checks.length,
      failures: failures.length,
      scenarios: report.scenarios.length,
      failedScenarios: failedScenarios.length,
      liveBackend: report.liveBackend,
      failed: failures.map((item) => item.name),
      screenshots: report.screenshots.length,
    },
    null,
    2,
  ),
);
if (failures.length || failedScenarios.length) process.exit(1);
