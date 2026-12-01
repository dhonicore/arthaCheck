import { mkdir, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

/** Motion verification: frame-sampled interpolation (not screenshots) + videos.
 * Dev server must serve the working tree (http://127.0.0.1:3000). */
const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const OUT = resolve("artifacts/motion");
await mkdir(OUT, { recursive: true });

// Raw Playwright recordings left by interrupted runs are not usable evidence.
for (const name of await readdir(OUT)) {
  if (/^page@.*\.webm$/.test(name)) await rm(resolve(OUT, name), { force: true });
  else if (name.endsWith(".webm")) {
    const path = resolve(OUT, name);
    if ((await stat(path)).size === 0) await rm(path, { force: true });
  }
}

const report = {
  base,
  generatedAt: new Date().toISOString(),
  checks: [],
  scenarios: [],
  videos: [],
  failures: [],
};

function check(name, condition, detail) {
  const entry = { name, pass: Boolean(condition), detail };
  report.checks.push(entry);
  if (!condition) throw new Error(`Check failed: ${name}${detail ? ` — ${detail}` : ""}`);
}

async function sampleFrames(page, fnSource, ms = 500) {
  return page.evaluate(
    ([source, duration]) => {
      const fn = new Function(`return (${source})`)();
      return new Promise((resolve) => {
        const values = [];
        const start = performance.now();
        const tick = () => {
          try {
            values.push(fn());
          } catch {
            values.push(null);
          }
          if (performance.now() - start < duration) requestAnimationFrame(tick);
          else resolve(values);
        };
        requestAnimationFrame(tick);
      });
    },
    [fnSource, ms],
  );
}
const distinct = (values) => [...new Set(values.filter((v) => v !== null && v !== undefined))];
const midOpacity = (values) => distinct(values).filter((v) => Number(v) > 0 && Number(v) < 1);

const diagnostics = (page) =>
  page.evaluate(() => {
    const visible = [...document.querySelectorAll("button, a, [role='button']")].filter((el) => el.getClientRects().length);
    return {
      theme: document.documentElement.dataset.theme ?? "light",
      horizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      visibleMains: [...document.querySelectorAll("main")].filter((m) => m.getClientRects().length).length,
      smallTargets: visible
        .map((el) => {
          const rect = el.getBoundingClientRect();
          return { label: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 28), w: Math.round(rect.width), h: Math.round(rect.height) };
        })
        .filter((item) => item.w > 0 && item.h > 0 && (item.w < 48 || item.h < 48)),
      smallTargetCount: visible.filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && (rect.width < 48 || rect.height < 48);
      }).length,
    };
  });

const browser = await chromium.launch({ headless: true });

async function recordScenario(name, width, height, actions, { reducedMotion = false, theme = "light" } = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    recordVideo: { dir: OUT, size: { width, height } },
    reducedMotion: reducedMotion ? "reduce" : "no-preference",
    colorScheme: theme,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 300)));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text().slice(0, 300));
  });
  page.setDefaultTimeout(25_000);
  const scenario = { name, width, height, theme, reducedMotion, errors };
  try {
    try {
      await actions(page, scenario);
    } catch (cause) {
      scenario.failure = {
        message: String(cause?.message ?? cause),
        url: page.url(),
        body: (await page.locator("body").innerText().catch(() => "")).slice(0, 400),
      };
      throw cause;
    }
    scenario.diagnostics = await diagnostics(page);
    check(`${name}: no horizontal overflow`, !scenario.diagnostics.horizontalOverflow);
    check(`${name}: no console errors`, errors.length === 0, errors.join(" | "));
  } finally {
    const raw = await page.video().path();
    await context.close();
    if (raw) {
      const dest = resolve(OUT, `${name}.webm`);
      await rm(dest, { force: true });
      await rename(raw, dest);
      const { size } = await stat(dest);
      check(`${name}: usable video recording`, size > 10_000, `${size} bytes`);
      scenario.video = { path: dest, bytes: size };
      report.videos.push(dest);
    }
    report.scenarios.push(scenario);
  }
}

try {
  // 1. Disclosure expand/collapse (desktop, light): secondary paths reveal
  // with animated height; closed panels stay inert for keyboard users.
  await recordScenario("01-disclosure", 1440, 900, async (page) => {
    await page.goto(base, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Enter manually" }).click();
    const heights = distinct(await sampleFrames(page, `() => { const el = document.querySelector('#alt-manual-panel'); return el ? Math.round(el.getBoundingClientRect().height) : null; }`, 500)).filter((v) => typeof v === "number");
    check("manual panel expands through intermediate heights", heights.length >= 3, `frames=${heights.length}`);
    check("closed paste panel is inert", (await page.locator("#alt-paste-panel[inert]").count()) === 1);
    await page.getByRole("button", { name: "Paste a message" }).click();
    const pasteHeights = distinct(await sampleFrames(page, `() => { const el = document.querySelector('#alt-paste-panel'); return el ? Math.round(el.getBoundingClientRect().height) : null; }`, 500)).filter((v) => typeof v === "number");
    check("paste panel expands through intermediate heights", pasteHeights.length >= 3, `frames=${pasteHeights.length}`);
    check("collapsed manual panel leaves keyboard order", (await page.locator("#alt-manual-panel[inert]").count()) === 1);
  });

  // 2. Screen transition, breakdown expand, figure tween, layout stability.
  await recordScenario("02-receipt-flow", 1440, 900, async (page, scenario) => {
    await page.goto(base, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Try a sample offer|Try an example/ }).click();
    await page.getByTestId("entry-see-cost").waitFor();
    const before = await page.locator("main").last().evaluate((el) => el.getBoundingClientRect().top);
    const opacitySampling = page.evaluate(() => new Promise((resolve) => {
      const values = [];
      const start = performance.now();
      const tick = () => {
        const mains = [...document.querySelectorAll("main")].filter((m) => m.getClientRects().length);
        values.push(mains.length ? getComputedStyle(mains[mains.length - 1]).opacity : null);
        if (performance.now() - start < 500) requestAnimationFrame(tick);
        else resolve(values);
      };
      requestAnimationFrame(tick);
    }));
    await page.getByTestId("entry-see-cost").click({ force: true });
    const mid = midOpacity(await opacitySampling);
    check("screen transition crossfades", mid.length >= 2, `mid=${mid.slice(0, 4).join(",")}`);
    await page.waitForTimeout(350);
    const after = await page.locator("main").last().evaluate((el) => el.getBoundingClientRect().top);
    scenario.screenTopShiftPx = Math.round(Math.abs(after - before));
    check("screen navigation has no large layout jump", Math.abs(after - before) <= 24, `${scenario.screenTopShiftPx}px`);
    await page.getByText("See the breakdown").click({ force: true });
    const heights = distinct(await sampleFrames(page, `() => { const el = document.querySelector('#receipt-deductions'); return el ? el.getBoundingClientRect().height : null; }`, 500)).filter((v) => typeof v === "number");
    check("breakdown expands through intermediate heights", heights.length >= 3, `frames=${heights.length}`);
    await page.getByText("Hide the breakdown").click({ force: true });
    await page.waitForTimeout(400);
    check("breakdown collapses cleanly", (await page.locator("#receipt-deductions").count()) === 0);
  });

  // 3. Button press feedback sampled across the press, not one frame.
  await recordScenario("03-press", 1440, 900, async (page) => {
    await page.goto(base, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Paste a message" }).click();
    await page.waitForTimeout(450);
    const btn = page.getByTestId("analyze-offer");
    const box = await btn.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    const transforms = await sampleFrames(page, `() => getComputedStyle(document.querySelector('[data-testid="analyze-offer"]')).transform`, 350);
    await page.mouse.up();
    const scales = transforms.map((t) => (typeof t === "string" && t.startsWith("matrix(") ? Number(t.slice(7).split(",")[0]) : null)).filter((n) => Number.isFinite(n));
    check("primary button compresses on press", Math.min(...scales) < 0.99, `min=${Math.min(...scales).toFixed(3)}`);
    await page.mouse.move(box.x - 40, box.y - 40);
    await page.waitForTimeout(400);
    const rest = await btn.evaluate((el) => getComputedStyle(el).transform);
    check("button returns to rest after release", rest === "none" || rest === "matrix(1, 0, 0, 1, 0, 0)", rest);
  });

  // 4. Real document audit: analysis -> findings -> drawer open/close -> receipt.
  // Requires a live backend; skipped in backend-less environments.
  const SKIP_BACKEND = process.env.SKIP_BACKEND === "1";
  if (!SKIP_BACKEND) await recordScenario("04-drawer", 1440, 900, async (page, scenario) => {
    await page.goto(base, { waitUntil: "networkidle" });
    await page.locator("#offer-upload").setInputFiles("public/sample-kfs.pdf");
    await page.getByTestId("verification-card").waitFor({ timeout: 60_000 });
    scenario.auditSource = await page.locator("body").innerText().then((t) => (t.includes("Sample KFS") ? "sample-kfs" : "uploaded-pdf"));
    await page.getByTestId("toggle-findings").click();
    await page.getByText("Severity-sorted flags").waitFor();
    const opening = page.evaluate(() => new Promise((resolve) => {
      const values = [];
      const start = performance.now();
      const tick = () => {
        const el = document.querySelector('[role="dialog"]');
        values.push(el ? getComputedStyle(el).opacity + "|" + getComputedStyle(el).transform : null);
        if (performance.now() - start < 600) requestAnimationFrame(tick);
        else resolve(values);
      };
      requestAnimationFrame(tick);
    }));
    await page.getByRole("button", { name: "See in PDF" }).first().click();
    const openFrames = distinct(await opening);
    check("drawer opens through spring frames", openFrames.some((v) => v && !v.startsWith("1|none")), `frames=${openFrames.length}`);
    await page.waitForTimeout(1200);
    const closing = page.evaluate(() => new Promise((resolve) => {
      const values = [];
      const start = performance.now();
      const tick = () => {
        const el = document.querySelector('[role="dialog"]');
        values.push(el ? getComputedStyle(el).opacity + "|" + getComputedStyle(el).transform : null);
        if (performance.now() - start < 600) requestAnimationFrame(tick);
        else resolve(values);
      };
      requestAnimationFrame(tick);
    }));
    await page.getByRole("button", { name: "Close citation" }).click();
    const closeFrames = distinct(await closing);
    check("drawer closes through spring frames", closeFrames.some((v) => v && !v.startsWith("1|none")), `frames=${closeFrames.length}`);
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await page.locator('[data-testid="toggle-findings"]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    const clickable = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="toggle-findings"]');
      const rect = el.getBoundingClientRect();
      return Boolean(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)?.closest('[data-testid="toggle-findings"]'));
    });
    check("drawer close releases interaction immediately", clickable);
    await page.getByTestId("confirm-extracted-fields").click();
    await page.getByText("RBI Red-Flag Audit").waitFor();
    const toReceipt = page.evaluate(() => new Promise((resolve) => {
      const values = [];
      const start = performance.now();
      const tick = () => {
        const mains = [...document.querySelectorAll("main")].filter((m) => m.getClientRects().length);
        values.push(mains.length ? getComputedStyle(mains[mains.length - 1]).opacity : null);
        if (performance.now() - start < 450) requestAnimationFrame(tick);
        else resolve(values);
      };
      requestAnimationFrame(tick);
    }));
    await page.getByText("Back to receipt").click();
    check("document result crossfades into receipt", midOpacity(await toReceipt).length >= 2);
  });

  // 5. Budget entrance + slider figure tween.
  await recordScenario("05-budget", 1440, 900, async (page) => {
    await page.goto(`${base}/budget?emi=5000&principal=100000&tenure=24&deductions=5200&apr=23.7`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /How much of your pay goes to loans/ }).click();
    await page.getByTestId("foir-legend").waitFor();
    const pill = page.getByTestId("context-header-pill");
    check("budget sections settle visible", (await pill.evaluate((el) => getComputedStyle(el).opacity)) === "1");
    const slider = page.getByRole("slider", { name: /Income Change|Pay change/ });
    const readings = page.evaluate(() => new Promise((resolve) => {
      const values = [];
      const start = performance.now();
      const tick = () => {
        const el = document.querySelector('[data-testid="survival-card-planned"]');
        values.push(el ? el.textContent?.replace(/\s+/g, " ").slice(0, 40) : null);
        if (performance.now() - start < 700) requestAnimationFrame(tick);
        else resolve(values);
      };
      requestAnimationFrame(tick);
    }));
    await slider.focus();
    await page.keyboard.press("End");
    const seen = distinct(await readings);
    check("slider input tweens figures", seen.length >= 2, `readings=${seen.slice(0, 4).join("|")}`);
  });

  // 6. Reduced motion: tab, screen and drawer all settle instantly.
  await recordScenario("06-reduced-motion", 1440, 900, async (page) => {
    await page.goto(base, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Enter manually/ }).click();
    const panel = distinct(await sampleFrames(page, `() => { const el = document.querySelector('#alt-manual-panel'); return el ? Math.round(el.getBoundingClientRect().height) : null; }`, 400));
    check("reduced motion skips panel animation", panel.length === 1, panel.join(","));
    await page.getByRole("button", { name: /Paste a message/ }).click();
    await page.waitForTimeout(250);
    await page.getByRole("button", { name: /Try a sample offer|Try an example/ }).click();
    await page.getByTestId("entry-see-cost").waitFor();
    const sampling = page.evaluate(() => new Promise((resolve) => {
      const values = [];
      const start = performance.now();
      const tick = () => {
        const mains = [...document.querySelectorAll("main")].filter((m) => m.getClientRects().length);
        values.push(mains.length ? getComputedStyle(mains[mains.length - 1]).opacity : null);
        if (performance.now() - start < 400) requestAnimationFrame(tick);
        else resolve(values);
      };
      requestAnimationFrame(tick);
    }));
    await page.getByTestId("entry-see-cost").click({ force: true });
    const screens = distinct(await sampling);
    check("reduced motion skips screen crossfade", screens.every((v) => v === "1"), screens.join(","));
  }, { reducedMotion: true });

  // 7. Mobile receipt flow.
  await recordScenario("07-mobile", 390, 844, async (page) => {
    await page.goto(base, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Try a sample offer|Try an example/ }).click();
    await page.getByTestId("entry-see-cost").waitFor();
    await page.getByTestId("entry-see-cost").click({ force: true });
    await page.getByText("See the breakdown").click({ force: true });
    await page.waitForTimeout(600);
  });

  // 8. Dark mode desktop: theme crossfade, tabs, receipt, breakdown.
  await recordScenario("08-dark-mode", 1440, 900, async (page, scenario) => {
    await page.goto(base, { waitUntil: "networkidle" });
    const toggle = page.getByRole("button", { name: "Switch to dark mode" });
    const iconFrames = page.evaluate(() => new Promise((resolve) => {
      const values = [];
      const start = performance.now();
      const tick = () => {
        const icon = document.querySelector('button[aria-label$="mode"] span');
        values.push(icon ? getComputedStyle(icon).opacity + "|" + getComputedStyle(icon).transform : null);
        if (performance.now() - start < 350) requestAnimationFrame(tick);
        else resolve(values);
      };
      requestAnimationFrame(tick);
    }));
    await toggle.click();
    check("theme icon animates between states", distinct(await iconFrames).some((v) => v && !v.startsWith("1|none")));
    check("dark theme applied", (await page.locator("html").getAttribute("data-theme")) === "dark");
    await page.getByRole("button", { name: /Rough numbers|Enter manually/ }).click();
    await page.waitForTimeout(350);
    await page.getByRole("button", { name: /Scan offer|Paste a message/ }).click();
    await page.waitForTimeout(350);
    await page.getByRole("button", { name: /Try a sample offer|Try an example/ }).click();
    await page.getByTestId("entry-see-cost").waitFor();
    await page.getByTestId("entry-see-cost").click({ force: true });
    await page.getByText("See the breakdown").click({ force: true });
    await page.waitForTimeout(400);
    scenario.theme = await page.locator("html").getAttribute("data-theme");
  }, { theme: "dark" });

  // 9. Mobile dark drawer open/close with touch-target diagnostics.
  // Requires a live backend; skipped in backend-less environments.
  if (!SKIP_BACKEND) await recordScenario("09-mobile-dark-drawer", 390, 844, async (page) => {
    await page.goto(base, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Switch to dark mode" }).click();
    await page.locator("#offer-upload").setInputFiles("public/sample-kfs.pdf");
    await page.getByTestId("verification-card").waitFor({ timeout: 60_000 });
    await page.getByTestId("field-source-principal").click();
    await page.getByRole("dialog").waitFor();
    await page.waitForTimeout(900);
    check("mobile drawer renders source evidence", (await page.locator('[role="dialog"] canvas').count()) > 0);
    await page.getByRole("button", { name: "Close citation" }).click();
    await page.getByRole("dialog").waitFor({ state: "detached" });
  }, { theme: "dark" });
} catch (cause) {
  report.failures.push(String(cause?.message ?? cause));
} finally {
  await browser.close();
  report.failures.push(...report.checks.filter((item) => !item.pass).map((item) => item.name));
  await writeFile(resolve(OUT, "report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ checks: report.checks, failures: report.failures, videos: report.videos }, null, 2));
  if (report.failures.length) process.exitCode = 1;
}
