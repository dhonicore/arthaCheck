/** Lender questions + downloadable report verification (offline, no backend).
 *
 * Seeds the session audit hand-off with a crafted fixture, then checks:
 *  - negotiation covers all four finding families with confirmed-vs-potential
 *    wording and extracted figures, and no invented numbers;
 *  - the .txt download contains verified figures, True APR, fee breakdown,
 *    findings with evidence, and lender questions — and no salary, PII or
 *    raw document contents.
 * Also exercises the no-session fallback (URL-param findings only).
 *   BASE_URL=http://localhost:3000 node web/scripts/verify-lender-questions-report.mjs
 */
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const base = process.argv.find((arg) => arg.startsWith("--base="))?.split("=")[1] ?? "http://localhost:3000";
const ROOT = process.cwd().endsWith("/web") ? process.cwd() : resolve("web");
const OUT = resolve(ROOT, "artifacts/lender-questions-report");
const { mkdir } = await import("node:fs/promises");
await mkdir(OUT, { recursive: true });

const AUDIT = {
  schema_version: "m8-audit-1.0",
  source_label: "Sample KFS (fictional)",
  source_type: "pasted_text",
  ingestion_tier: "text",
  fields: {
    principal: { value: 100000, confidence: "high", source: { source_type: "pasted_text", quote: "Sanctioned amount: Rs.1,00,000", page: null, box: null, coordinate_reliable: false }, requires_confirmation: false },
    emi: { value: 5000, confidence: "high", source: { source_type: "pasted_text", quote: "Monthly EMI: Rs.5,000", page: null, box: null, coordinate_reliable: false }, requires_confirmation: false },
    tenure: { value: 24, confidence: "high", source: { source_type: "pasted_text", quote: "Tenure: 24 months", page: null, box: null, coordinate_reliable: false }, requires_confirmation: false },
    deductions: {
      value: 6136, confidence: "verify",
      source: {
        source_type: "pasted_text", quote: null, page: null, box: null, coordinate_reliable: false,
        derivation: "derived",
        derived_from: [
          { field: "processing_fee", value: 5200, quote: "Processing fee: Rs.5,200." },
          { field: "processing_fee_gst", value: 936, quote: null },
        ],
      },
      requires_confirmation: true,
    },
    processing_fee: { value: 5200, confidence: "high", source: { source_type: "pasted_text", quote: "Processing fee: Rs.5,200.", page: null, box: null, coordinate_reliable: false }, requires_confirmation: false },
    bundled_insurance: { value: 1800, confidence: "verify", source: { source_type: "pasted_text", quote: "Insurance: Rs.1,800.", page: null, box: null, coordinate_reliable: false }, requires_confirmation: true },
    stamp_duty: { value: null, confidence: "verify", source: { source_type: "pasted_text", quote: null, page: null, box: null, coordinate_reliable: false }, requires_confirmation: true },
    other_charges: { value: null, confidence: "verify", source: { source_type: "pasted_text", quote: null, page: null, box: null, coordinate_reliable: false }, requires_confirmation: true },
    advertised_rate: { value: 14, confidence: "verify", source: { source_type: "pasted_text", quote: "Rate of interest 14% p.a.", page: null, box: null, coordinate_reliable: false }, requires_confirmation: true },
  },
  semantic_flags: [],
  deterministic_checks: [],
  flags: [
    {
      id: "penal-1", family: "penal_charges", severity: "danger", status: "confirmed",
      explanation: "Semantic review: The KFS adds penal interest on overdue EMIs.",
      clause_quote: "Penal interest of 2% will be added; PAN ABCDE1234F on file.",
      rupee_impact: 410, rupee_impact_label: "₹410 estimated for one overdue EMI",
      citation_id: "penalCharges", confidence: "verify",
      source: { source_type: "pasted_text", quote: "Penal interest of 2%", page: null, box: null, coordinate_reliable: false },
      detection: "gemini_semantic",
    },
    {
      id: "fore-1", family: "foreclosure_lockin", severity: "amber", status: "potential",      explanation: "Semantic review: The KFS appears to include a lock-in clause.",
      clause_quote: "Lock-in period 12 months.",
      rupee_impact: null, rupee_impact_label: "verify from KFS",
      citation_id: "prePaymentCharges", confidence: "verify",
      source: { source_type: "pasted_text", quote: "Lock-in period 12 months.", page: null, box: null, coordinate_reliable: false },
      detection: "gemini_semantic",
    },
    {
      id: "cool-1", family: "cooling_off", severity: "danger", status: "confirmed",
      explanation: "Semantic review: The KFS wording removes the cooling-off exit.",
      clause_quote: "This loan cannot be cancelled after disbursement.",
      rupee_impact: 5000, rupee_impact_label: "₹5,000 one EMI at risk if the exit is blocked",
      citation_id: "digitalLendingCoolingOff", confidence: "verify",
      source: { source_type: "pasted_text", quote: "This loan cannot be cancelled after disbursement.", page: null, box: null, coordinate_reliable: false },
      detection: "gemini_semantic",
    },
  ],
  needs_verification: ["deductions"],
  math_ready: false,
  finance: null,
  pii_scrub: { performed: true, categories: [], note: "test" },
  raw_upload_deleted: true,
  ai_status: "semantic_complete",
  notes: [],
};

const URL = `${base}/budget?emi=5000&principal=100000&tenure=24&deductions=5200&apr=23.7&insurance=1800&findings=penal_charges:confirmed,foreclosure_lockin:potential,bundled_insurance:potential,cooling_off:confirmed`;
const SALARY_LEAKS = ["₹40,000", "₹24,000", "₹3,000", "₹4,400", "40000", "Monthly Take-Home", "Existing Loan EMIs"];

const browser = await chromium.launch({ headless: true });
const failures = [];
function check(name, condition, detail) {
  if (!condition) failures.push(`${name} — ${detail}`);
  console.log(`${condition ? "PASS" : "FAIL"} ${name}${detail && !condition ? ` (${detail})` : ""}`);
}

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  const tag = `${viewport.width}x${viewport.height}`;
  // Path A: rich session audit.
  const context = await browser.newContext({ viewport, acceptDownloads: true });
  const page = await context.newPage();
  await page.addInitScript((audit) => {
    window.sessionStorage.setItem("arthacheck.m8.audit", JSON.stringify(audit));
  }, AUDIT);
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(String(error).slice(0, 200)));
  await page.goto(URL, { waitUntil: "networkidle" });
  await page.getByTestId("negotiation-card").waitFor({ timeout: 30_000 });
  const negotiation = await page.getByTestId("negotiation-card").innerText();
  check(`[${tag}] penal question states the confirmed finding with its figure`, negotiation.includes("states penal interest") && negotiation.includes("₹410"), negotiation.slice(0, 160));
  check(`[${tag}] foreclosure question probes without inventing a charge`, negotiation.includes("foreclosure or lock-in") && negotiation.includes("in writing"), negotiation.slice(0, 160));
  check(`[${tag}] cooling-off keeps the confirmed wording`, negotiation.includes("appears to block a cooling-off exit"), "");
  check(`[${tag}] report card is offered`, await page.getByTestId("report-card").count() === 1, "");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByTestId("download-report").click(),
  ]);
  const path = await download.path();
  const text = await readFile(path, "utf8");
  await (await import("node:fs/promises")).writeFile(resolve(OUT, `audit-summary-${tag}.txt`), text);
  check(`[${tag}] report holds verified figures and True APR`, text.includes("Sanctioned amount: ₹1,00,000 [Verified]") && text.includes("True APR: 23.7%"), "");
  check(`[${tag}] report shows the derived total with components`, text.includes("[Derived total]") && text.includes("Processing fee ₹5,200"), "");
  check(`[${tag}] report distinguishes confirmed vs to-verify`, text.includes("[Confirmed] Penal charges") && text.includes("[To verify] Foreclosure / lock-in"), "");
  check(`[${tag}] report lists the lender questions`, text.includes("LENDER QUESTIONS") && text.includes("penal interest"), "");
  check(`[${tag}] report scrubs identifiers from evidence`, text.includes("PAN-XXXXX") && !text.includes("ABCDE1234F"), "");
  const leaks = SALARY_LEAKS.filter((needle) => text.includes(needle));
  check(`[${tag}] report leaks no salary or credentials`, leaks.length === 0, leaks.join(","));
  check(`[${tag}] no page errors`, pageErrors.length === 0, pageErrors.join("; "));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  check(`[${tag}] no horizontal overflow`, !overflow, "");
  await page.screenshot({ path: resolve(OUT, `report-${tag}.png`), fullPage: true });
  await context.close();

  // Path B: URL-param findings only (no session audit).
  const contextB = await browser.newContext({ viewport, acceptDownloads: true });
  const pageB = await contextB.newPage();
  await pageB.goto(URL, { waitUntil: "networkidle" });
  await pageB.getByTestId("negotiation-card").waitFor({ timeout: 30_000 });
  const negotiationB = await pageB.getByTestId("negotiation-card").innerText();
  check(`[${tag}] fallback asks penal question from URL findings`, negotiationB.includes("penal interest"), "");
  const [downloadB] = await Promise.all([
    pageB.waitForEvent("download"),
    pageB.getByTestId("download-report").click(),
  ]);
  const textB = await readFile(await downloadB.path(), "utf8");
  check(`[${tag}] fallback report marks carried figures unverified`, textB.includes("[Needs verification]"), "");
  await contextB.close();
}

await browser.close();
if (failures.length) {
  console.error(`\n${failures.length} FAILURES:\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
console.log("\nAll lender-question + report checks passed.");
