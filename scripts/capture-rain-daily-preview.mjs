/**
 * Before/after shots of daily rain and the About panel.
 *
 * Usage: node scripts/capture-rain-daily-preview.mjs before|after
 * Dev server must already be on http://127.0.0.1:5173.
 */
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.argv[2] === "after" ? "after" : "before";
const outDir = "/agent/repos/RoamingEye/docs/rain-daily-preview";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

async function boot(page, hash) {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
  });
  await page.goto(`http://127.0.0.1:5173/${hash}`, {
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
    { timeout: 45000 }
  );
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
  return errors;
}

async function shot(page, name) {
  await page.screenshot({
    path: `${outDir}/${phase}-${name}.png`,
    animations: "disabled",
  });
  console.log("wrote", `${phase}-${name}.png`);
}

const latestHash = "#layer=precip&lat=5.00&lon=20.00&alt=2.20";
const olderHash = "#layer=precip&t=2026-03&lat=5.00&lon=20.00&alt=2.20";

async function waitTiles(page) {
  let tiles = 0;
  page.on("response", (res) => {
    if (res.url().includes("Precipitation") && res.ok()) tiles += 1;
  });
  const started = Date.now();
  while (tiles < 1 && Date.now() - started < 20000) {
    await page.waitForTimeout(400);
  }
  await page.waitForTimeout(1200);
}

// Desktop, newest rain, About open: this is the panel that covered the globe.
{
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const errors = await boot(page, latestHash);
  await waitTiles(page);
  const info = page.locator("#hud-info");
  if ((await info.getAttribute("aria-expanded")) !== "true") {
    await info.click();
  }
  await page
    .locator("p.legend__caption:not(.legend__photo)")
    .waitFor({ state: "visible" });
  await page.waitForTimeout(600);
  const readout = await page.locator(".timeline__readout").innerText();
  console.log("desktop latest readout:", readout.replaceAll("\n", " "));
  await shot(page, "rain-desktop");
  if (errors.length) console.log("desktop errors", errors);
  await page.close();
}

// Phone, newest rain, timeline visible.
{
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const errors = await boot(page, latestHash);
  await waitTiles(page);
  const readout = await page.locator(".timeline__readout").innerText();
  console.log("phone latest readout:", readout.replaceAll("\n", " "));
  await shot(page, "rain-phone");
  if (errors.length) console.log("phone errors", errors);
  await page.close();
}

// Older month, so the one-day label can be compared.
for (const [name, viewport, touch] of [
  ["older-desktop", { width: 1440, height: 900 }, false],
  ["older-phone", { width: 390, height: 844 }, true],
]) {
  const page = await browser.newPage({ viewport, hasTouch: touch });
  const errors = await boot(page, olderHash);
  await waitTiles(page);
  const readout = await page.locator(".timeline__readout").innerText();
  console.log(name, "readout:", readout.replaceAll("\n", " "));
  await shot(page, name);
  if (errors.length) console.log(name, "errors", errors);
  await page.close();
}

// Layer menu, where the rain subtitle lives.
{
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const errors = await boot(page, latestHash);
  await page.locator(".layer-selector__trigger").click();
  const rain = page.locator(".layer-selector__option", { hasText: "Rain" });
  await rain.waitFor();
  await rain.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const sub = await rain.locator(".layer-selector__option-desc").innerText();
  console.log("sheet subtitle:", sub);
  await shot(page, "sheet-phone");
  if (errors.length) console.log("sheet errors", errors);
  await page.close();
}

for (const [name, viewport, touch] of [
  ["sources-desktop", { width: 1440, height: 900 }, false],
  ["sources-phone", { width: 390, height: 844 }, true],
]) {
  const page = await browser.newPage({ viewport, hasTouch: touch });
  const errors = await boot(page, "#sources/precip");
  await page
    .locator("#sources-title")
    .waitFor({ state: "visible", timeout: 20000 });
  await page.waitForTimeout(800);
  await shot(page, name);
  if (errors.length) console.log(name, "errors", errors);
  await page.close();
}

await browser.close();
