/** OCR engine micro-benchmark: split worker init vs recognize vs warm reuse.
 *
 * Spins a local static server over the real vendored engine files plus the
 * scan fixture, then times createWorker + two sequential recognizes in a
 * real Chromium page. No app code, no network beyond localhost.
 *   node web/scripts/bench-ocr-engine.mjs [--reps=3]
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { chromium } from "playwright";

const ROOT = process.cwd().endsWith("/web") ? process.cwd() : resolve("web");
const repsArg = Number(process.argv.find((a) => a.startsWith("--reps="))?.split("=")[1]);
const REPS = Number.isFinite(repsArg) && repsArg > 0 ? Math.floor(repsArg) : 3;

const MIME = { ".js": "text/javascript", ".wasm": "application/wasm", ".gz": "application/gzip", ".png": "image/png", ".html": "text/html" };
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://x");
    const table = {
      "/t.js": resolve(ROOT, "node_modules/tesseract.js/dist/tesseract.esm.min.js"),
      "/worker.min.js": resolve(ROOT, "node_modules/tesseract.js/dist/worker.min.js"),
      "/scan.png": resolve(ROOT, "artifacts/m8/fixture-scan.png"),
    };
    let file;
    if (table[url.pathname]) file = table[url.pathname];
    else if (url.pathname.startsWith("/tz/")) file = resolve(ROOT, "public/tesseract", url.pathname.slice(4));
    else if (url.pathname.startsWith("/tzc/")) file = resolve(ROOT, "public/tesseract-core", url.pathname.slice(5));
    else if (url.pathname === "/") {
      res.writeHead(200, { "content-type": "text/html" }).end("<!doctype html><html><body>ocr-bench</body></html>");
      return;
    } else {
      res.writeHead(404).end();
      return;
    }
    const body = await readFile(file);
    res.writeHead(200, { "content-type": MIME[extname(file)] ?? "application/octet-stream" }).end(body);
  } catch {
    res.writeHead(500).end();
  }
});
await new Promise((r) => server.listen(0, r));
const port = server.address().port;

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
await page.goto(`http://localhost:${port}/`);
const out = await page.evaluate(async (reps) => {
  const T = (await import("/t.js")).default;
  const createWorker = T.createWorker;
  const rows = [];
  for (let i = 0; i < reps; i += 1) {
    const t0 = performance.now();
    const worker = await createWorker("eng", 1, {
      langPath: "/tz", gzip: true, cacheMethod: "none",
      workerPath: "/worker.min.js", corePath: "/tzc",
    });
    const initMs = performance.now() - t0;
    const bytes = await fetch("/scan.png").then((r) => r.arrayBuffer());
    const file = new File([bytes], "scan.png", { type: "image/png" });
    const t1 = performance.now();
    const r1 = await worker.recognize(file, {}, { text: true, blocks: true });
    const rec1Ms = performance.now() - t1;
    const t2 = performance.now();
    const r2 = await worker.recognize(file, {}, { text: true, blocks: true });
    const rec2Ms = performance.now() - t2;
    await worker.terminate();
    rows.push({
      initMs: Math.round(initMs * 10) / 10,
      recColdMs: Math.round(rec1Ms * 10) / 10,
      recWarmMs: Math.round(rec2Ms * 10) / 10,
      chars: r1.data.text.length,
      stable: r1.data.text === r2.data.text,
    });
  }
  return rows;
}, REPS);
await browser.close();
server.close();

const pick = (k) => out.map((r) => r[k]);
const stats = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return { n: s.length, p50: s[Math.floor(s.length / 2)], p95: s[s.length - 1] };
};
console.log(JSON.stringify({
  reps: REPS,
  init_ms: stats(pick("initMs")),
  recognize_cold_ms: stats(pick("recColdMs")),
  recognize_warm_reuse_ms: stats(pick("recWarmMs")),
  chars: out[0]?.chars ?? null,
  warm_text_stable: out.every((r) => r.stable),
}, null, 2));
