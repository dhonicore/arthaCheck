import { mkdir, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";

const base = process.argv.find((arg) => arg.startsWith("--base="))?.split("=")[1] ?? "http://localhost:3000";
const vectors = JSON.parse(readFileSync("../docs/finance-golden-vectors.json", "utf8"));
const byId = (id) => vectors.vectors.find((item) => item.id === id);
const loan = byId("apr-sample");

const OUT = resolve("artifacts/m7");
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const checks = [];

function check(name, expected, actual, pass) {
  checks.push({ name, expected, actual, pass });
}

// Screen 1 — manual entry with the exact golden-vector figures.
await page.goto(
  `${base}/?edit=1&emi=5000&principal=100000&tenure=24&deductions=5200`,
  { waitUntil: "networkidle" },
);
await page.waitForTimeout(250);
const screen1 = await page.locator("body").innerText();
check("screen1_true_apr_1dp", `${loan.expected.apr1d}%`, screen1.includes(`${loan.expected.apr1d}\n%`) ? `${loan.expected.apr1d}%` : "not found", screen1.includes(`${loan.expected.apr1d}\n%`));
check("screen1_cash_in_hand", "₹94,800", screen1.includes("₹94,800") ? "₹94,800" : "not found", screen1.includes("₹94,800"));
check("screen1_total_payback", "₹1,20,000", screen1.includes("₹1,20,000") ? "₹1,20,000" : "not found", screen1.includes("₹1,20,000"));

// Screen 2 — same loan context, savings included, golden 3-state vector.
await page.goto(
  `${base}/budget?emi=5000&principal=100000&tenure=24&deductions=5200&apr=23.7`,
  { waitUntil: "networkidle" },
);
await page.getByRole("switch").click();
// Wait for the backend figure to arrive and the 350ms figure tween to finish.
await page.waitForTimeout(1200);
const foirLabel = (await page.getByTestId("foir-status-pill").innerText()).trim();
const planned = (await page.getByTestId("survival-card-planned").innerText()).replace(/\s+/g, " ");
const real = (await page.getByTestId("survival-card-real").innerText()).replace(/\s+/g, " ");
const shock = (await page.getByTestId("survival-card-shock").innerText()).replace(/\s+/g, " ");
check("screen2_foir_label", "Safe Zone (20% of salary)", foirLabel, foirLabel === "Safe Zone (20% of salary)");
check("screen2_planned_surplus", "₹4,000 left", planned.includes("₹4,000 left") ? "₹4,000 left" : planned, planned.includes("₹4,000 left"));
check("screen2_real_world_surplus", "₹400 left", real.includes("₹400 left") ? "₹400 left" : real, real.includes("₹400 left"));
check("screen2_shock_surplus", "-₹4,600 (Shortfall)", shock.includes("-₹4,600 (Shortfall)") ? "-₹4,600 (Shortfall)" : shock, shock.includes("-₹4,600 (Shortfall)"));

// M6 scheme comparison and share card use the same loan figures.
await page.getByTestId("govt-purpose-business").click();
await page.waitForTimeout(250);
const pmegp = (await page.getByTestId("scheme-row-pmegp").innerText()).replace(/\s+/g, " ");
check("screen2_pmepg_monthly_saving", "₹791/mo", pmegp.includes("₹791/mo") ? "₹791/mo" : pmegp, pmegp.includes("₹791/mo"));
const family = (await page.getByTestId("family-verdict-card").innerText()).replace(/\s+/g, " ");
check("screen2_share_cash_in_hand", "₹94,800", family.includes("₹94,800") ? "₹94,800" : family, family.includes("₹94,800"));
check("screen2_share_total_interest", "₹25,200", family.includes("₹25,200") ? "₹25,200" : family, family.includes("₹25,200"));

const summary = {
  total: checks.length,
  passed: checks.filter((item) => item.pass).length,
  failed: checks.filter((item) => !item.pass).map((item) => item.name),
  checks,
};
await writeFile(resolve(OUT, "cross-screen-consistency.json"), `${JSON.stringify(summary, null, 2)}\n`);
console.log(JSON.stringify({ total: summary.total, passed: summary.passed, failed: summary.failed }, null, 2));
await browser.close();
if (summary.failed.length) process.exitCode = 1;
