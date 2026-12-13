// After shots of a drawn Greenery history chart, once the line has finished.
// The before frames are the live-review pictures of the stall.
// Usage: npm run dev, then node scripts/capture-history-chart-preview.mjs
import { chromium } from "@playwright/test";
import { copyFile, mkdir } from "node:fs/promises";

const port = process.env.FRAME_PORT ?? "5173";
const outDir = "docs/history-chart-preview";
await mkdir(outDir, { recursive: true });

await copyFile(
  "docs/live-review-14/desk-chart.jpg",
  `${outDir}/before-desk-1440x900.jpg`
);
await copyFile(
  "docs/live-review-14/phone-chart.jpg",
  `${outDir}/before-phone-390x844.jpg`
);

const HASH = "#layer=ndvi&t=2026-11&lat=-3.40&lon=-62.00&alt=0.85";

const views = [
  { name: "desk-1440x900", width: 1440, height: 900 },
  { name: "phone-390x844", width: 390, height: 844 },
];

function launch() {
  return chromium.launch({
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  });
}

async function boot(page, tag) {
  await page.addInitScript(() => {
    try {
      window.localStorage.setItem("roamingeye:stories-welcome", "done");
      window.localStorage.setItem("roamingeye:theme", "dark");
    } catch {
      /* a fresh profile is already empty */
    }
  });
  await page.goto(`http://127.0.0.1:${port}/?shot=history-${tag}${HASH}`, {
    waitUntil: "domcontentloaded",
  });
  await page.waitForFunction(
    () => {
      const loader = document.querySelector("#loader");
      return (
        window.__APP_READY__ === true &&
        !!loader &&
        window.getComputedStyle(loader).visibility === "hidden"
      );
    },
    null,
    { timeout: 90000 }
  );
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
    document.documentElement.dataset.theme = "dark";
  });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
}

async function armDraw(page) {
  const phone = (page.viewportSize()?.width ?? 0) < 600;
  if (phone) {
    await page.locator("#more-button").click();
    await page.locator("#more-menu").waitFor({ state: "visible" });
  }
  await page.locator(".draw-button").click();
  await page.waitForFunction(
    () =>
      document.querySelector(".draw-button")?.getAttribute("aria-pressed") ===
      "true",
    null,
    { timeout: 15000 }
  );
}

async function dragBox(page) {
  const canvas = page.locator("#globe");
  const box = await canvas.boundingBox();
  if (!box) throw new Error("globe has no box");
  const phone = (page.viewportSize()?.width ?? 0) < 600;
  const cx = box.x + box.width * (phone ? 0.55 : 0.48);
  const cy = box.y + box.height * 0.46;
  const dx = Math.min(box.width, box.height) * (phone ? 0.18 : 0.1);
  const dy = Math.min(box.width, box.height) * (phone ? 0.1 : 0.07);
  await page.mouse.move(cx - dx, cy - dy);
  await page.mouse.down();
  await page.mouse.move(cx + dx, cy + dy, { steps: 8 });
  await page.mouse.up();
  await page.locator(".probe.is-open").waitFor({
    state: "visible",
    timeout: 20000,
  });
}

async function waitForChart(page) {
  const status = page.locator(".probe__status");
  const started = Date.now();
  let last = "";
  while (Date.now() - started < 360000) {
    const text = ((await status.textContent().catch(() => "")) ?? "").trim();
    if (text !== last) {
      console.log(`${Math.round((Date.now() - started) / 1000)}s ${text}`);
      last = text;
    }
    if (/\d+ of \d+ months/.test(text)) return text;
    await page.waitForTimeout(1500);
  }
  throw new Error(`chart did not finish: ${last}`);
}

for (const view of views) {
  const browser = await launch();
  const page = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });
  try {
    await boot(page, view.name);
    await armDraw(page);
    await dragBox(page);
    const text = await waitForChart(page);
    const path = `${outDir}/after-${view.name}.jpg`;
    await page.screenshot({ path, type: "jpeg", quality: 76 });
    console.log(`wrote ${path}`);
    console.log(text);
  } finally {
    await browser.close();
  }
}
