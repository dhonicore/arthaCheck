import { readFile } from "node:fs/promises";
import { chromium } from "playwright";

const base = process.argv.find((arg) => arg.startsWith("--base="))?.split("=")[1] ?? "http://localhost:3000";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
const page = await context.newPage();

await page.addInitScript(() => {
  window.__drawnTexts = [];
  const original = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
    window.__drawnTexts.push(String(text));
    return original.call(this, text, ...args);
  };
});

await page.goto(
  `${base}/budget?emi=5000&principal=100000&tenure=24&deductions=5200&apr=23.7&insurance=1800&findings=bundled_insurance:potential,cooling_off:confirmed`,
  { waitUntil: "networkidle" },
);

// 1. Scheme comparison must disclose every assumption and avoid benefit guarantees.
await page.getByTestId("govt-purpose-business").click();
await page.waitForTimeout(250);
const disclosureText = (await page.locator('[data-testid="govt-matcher"]').innerText()).toLowerCase();
const requiredDisclosures = [
  "illustrative only",
  "uses this loan's true apr as a common reference rate",
  "not a scheme quote",
  "not an eligibility decision",
  "not an offer",
  "not financial advice",
  "published benefits",
];
const disclosureMissing = requiredDisclosures.filter((phrase) => !disclosureText.includes(phrase));
const guaranteeWords = ["guaranteed", "you will save", "assured benefit", "you qualify", "eligible for"];
const guaranteesFound = guaranteeWords.filter((word) => disclosureText.includes(word));

// 2. Share image: inspect every string drawn to the canvas and the downloaded PNG bytes.
const [download] = await Promise.all([
  page.waitForEvent("download"),
  page.getByTestId("share-verdict").click(),
]);
const png = await readFile(await download.path());
const drawn = await page.evaluate(() => window.__drawnTexts);
const forbiddenNumbers = ["₹40,000", "₹24,000", "₹3,000", "₹8,000", "₹4,400", "40000", "24000"];
const drawnLeaks = forbiddenNumbers.filter((needle) => drawn.some((line) => line.includes(needle)));
const pngLatin = png.toString("latin1");
const metadataLeaks = forbiddenNumbers.filter((needle) => pngLatin.includes(needle));
const metadataHasSalaryField = /Monthly Take-Home Salary|Existing Loan EMIs|Monthly Living Bills/i.test(pngLatin);
const drawnFigures = drawn.filter((line) => line.startsWith("₹") || line.includes("FOIR"));

const result = {
  schemeDisclosure: {
    requiredPhrases: requiredDisclosures,
    missing: disclosureMissing,
    guaranteeWordsFound: guaranteesFound,
    pass: disclosureMissing.length === 0 && guaranteesFound.length === 0,
  },
  shareImage: {
    drawnStrings: drawn,
    drawnFigures,
    drawnLeaks,
    metadataLeaks,
    metadataHasSalaryField,
    pngBytes: png.length,
    hasTextualMetadata: /tEXt|iTXt|zTXt/.test(pngLatin),
    pass:
      drawnLeaks.length === 0 &&
      metadataLeaks.length === 0 &&
      !metadataHasSalaryField &&
      drawnFigures.includes("₹94,800") &&
      drawnFigures.includes("₹25,200"),
  },
};
result.pass = result.schemeDisclosure.pass && result.shareImage.pass;
console.log(JSON.stringify(result, null, 2));
await browser.close();
if (!result.pass) process.exitCode = 1;
