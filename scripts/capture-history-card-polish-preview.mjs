// Before and after shots of the drawn history chart card.
// One browser per shot. JPEGs are written from PNG so a light face survives.
//
//   PHASE=before node scripts/capture-history-card-polish-preview.mjs
//   PHASE=after node scripts/capture-history-card-polish-preview.mjs
//
// FRAME_PORT defaults to 5173. ONLY=desk-dark runs a single shot.
import { chromium } from "@playwright/test";
import { execFile } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const phase = process.env.PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const only = process.env.ONLY ?? "";
const outDir = "docs/history-card-polish-preview";
await mkdir(outDir, { recursive: true });

const HASH = "#layer=ndvi&t=2026-11&lat=-3.40&lon=-62.00&alt=0.85";

const shots = [
  { name: "desk-dark-1440x900", width: 1440, height: 900, theme: "dark" },
  { name: "desk-light-1440x900", width: 1440, height: 900, theme: "light" },
  { name: "phone-dark-390x844", width: 390, height: 844, theme: "dark" },
  { name: "phone-light-390x844", width: 390, height: 844, theme: "light" },
].filter((shot) => !only || shot.name.startsWith(only));

function launch() {
  return chromium.launch({
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  });
}

async function saveJpeg(page, name) {
  const png = `/tmp/history-card-${phase}-${name}.png`;
  const file = `${outDir}/${phase}-${name}.jpg`;
  await page.screenshot({
    path: png,
    type: "png",
    animations: "disabled",
    timeout: 30000,
  });
  await execFileAsync("python3", [
    "-c",
    "from PIL import Image\n" +
      "Image.open(" +
      JSON.stringify(png) +
      ").convert('RGB').save(" +
      JSON.stringify(file) +
      ", quality=76, optimize=True)\n",
  ]);
  console.log("SHOT", file);
}

async function boot(page, theme, tag) {
  await page.addInitScript((mode) => {
    try {
      window.localStorage.setItem("roamingeye:stories-welcome", "done");
      window.localStorage.setItem("roamingeye:time-hint", "done");
      window.localStorage.setItem("roamingeye:theme", mode);
    } catch {
      /* a fresh profile is already empty */
    }
  }, theme);
  await page.goto(`http://127.0.0.1:${port}/?shot=${phase}-${tag}${HASH}`, {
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
  await page.evaluate((mode) => {
    document.documentElement.dataset.theme = mode;
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  }, theme);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);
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
    const done =
      phase === "before"
        ? /\d+ of \d+ months/.test(text)
        : /\d+ months \(/.test(text) && /Low /.test(text);
    if (done) return text;
    await page.waitForTimeout(1500);
  }
  throw new Error(`chart did not finish: ${last}`);
}

for (const shot of shots) {
  const browser = await launch();
  const page = await browser.newPage({
    viewport: { width: shot.width, height: shot.height },
    deviceScaleFactor: 1,
    colorScheme: shot.theme,
  });
  try {
    await boot(page, shot.theme, shot.name);
    await armDraw(page);
    await dragBox(page);
    const text = await waitForChart(page);
    await page.waitForTimeout(400);
    await saveJpeg(page, shot.name);
    console.log(text);
    const card = await page.locator(".probe").boundingBox();
    const download = await page
      .locator(".probe__download")
      .first()
      .boundingBox();
    const copy = await page.locator(".probe__download").nth(1).boundingBox();
    console.log(
      JSON.stringify({
        card,
        download,
        copy,
        status: text.slice(0, 240),
      })
    );
  } finally {
    await browser.close();
  }
}
