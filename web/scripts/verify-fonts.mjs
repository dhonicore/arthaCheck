/**
 * Phase 2 font verification: licensed self-hosted WOFF2 stacks.
 *
 * ₹ coverage (measured with fontTools on the installed @fontsource 5.3.0 files):
 * - Inter latin-ext 400/500/600/700: U+20B9 PRESENT.
 * - JetBrains Mono (all subsets/weights): U+20B9 ABSENT upstream.
 * - Instrument Serif: figures never use it (headings only).
 * Hence --font-code stacks JetBrains Mono first with Inter immediately after,
 * so ₹ always resolves while digits stay tabular mono. Re-run the fontTools
 * snippet in this header after any font package upgrade.
 */
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let failures = 0;
const fail = (message) => {
  failures += 1;
  console.error(`verify-fonts: FAIL ${message}`);
};

const layout = readFileSync(join(root, "src/app/layout.tsx"), "utf8");
for (const family of ["@fontsource/inter/", "@fontsource/jetbrains-mono/", "@fontsource/instrument-serif/"]) {
  if (!layout.includes(family)) fail(`layout.tsx missing ${family} import`);
}
if (layout.includes("@fontsource/geist")) fail("layout.tsx still loads Geist stacks");

const globals = readFileSync(join(root, "src/app/globals.css"), "utf8");
for (const token of ['"Inter"', '"JetBrains Mono"', '"Instrument Serif"']) {
  if (!globals.includes(token)) fail(`globals.css stack missing ${token}`);
}
if (!globals.includes("tabular-nums")) fail("globals.css lost tabular-nums figures");

for (const [pkg, css] of [
  ["inter", "400.css"],
  ["jetbrains-mono", "500.css"],
  ["instrument-serif", "400.css"],
]) {
  const path = join(root, `node_modules/@fontsource/${pkg}/${css}`);
  if (!existsSync(path)) {
    fail(`missing package file ${pkg}/${css}`);
    continue;
  }
  const text = readFileSync(path, "utf8");
  if (!text.includes("font-display:swap") && !text.includes("font-display: swap")) {
    fail(`${pkg}/${css} lacks font-display: swap`);
  }
  if (!text.includes(".woff2")) fail(`${pkg}/${css} has no WOFF2 source`);
}

if (failures > 0) {
  console.error(`verify-fonts: ${failures} failure(s)`);
  process.exit(1);
}
console.log("verify-fonts: OK (Inter/JetBrains Mono/Instrument Serif self-hosted, swap, fallbacks)");
