/**
 * Before/after shots of the Rain layer and its sources page.
 *
 * Usage: node scripts/capture-rain-imerg-preview.mjs before|after
 * Dev server must already be on http://127.0.0.1:5173.
 */
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.argv[2] === "after" ? "after" : "before";
const outDir = "/agent/repos/RoamingEye/docs/rain-imerg-preview";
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

const rainHash = "#layer=precip&t=2026-03&lat=5.00&lon=20.00&alt=2.20";

// Desktop rain: globe, legend, and the About caption.
{
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  let tiles = 0;
  page.on("response", (res) => {
    if (res.url().includes("Precipitation") && res.ok()) tiles += 1;
  });
  const errors = await boot(page, rainHash);
  const started = Date.now();
  while (tiles < 1 && Date.now() - started < 20000) {
    await page.waitForTimeout(400);
  }
  await page.waitForTimeout(1500);
  const info = page.locator("#hud-info");
  if ((await info.getAttribute("aria-expanded")) !== "true") {
    await info.click();
  }
  await page
    .locator("p.legend__caption:not(.legend__photo)")
    .waitFor({ state: "visible" });
  await page.waitForTimeout(1200);
  await shot(page, "rain-desktop");
  if (errors.length) console.log("desktop errors", errors);
  await page.close();
}

// Phone rain: the layer sheet, where the caption lives.
{
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const errors = await boot(page, rainHash);
  await page.waitForTimeout(2000);
  await page.locator(".layer-selector__trigger").click();
  await page.locator(".layer-selector__option-desc").first().waitFor();
  await page.waitForTimeout(600);
  await shot(page, "rain-phone");
  if (errors.length) console.log("phone errors", errors);
  await page.close();
}

// Sources page for the rain entry, desktop and phone.
for (const [name, viewport] of [
  ["sources-desktop", { width: 1440, height: 900 }],
  ["sources-phone", { width: 390, height: 844 }],
]) {
  const page = await browser.newPage({
    viewport,
    hasTouch: name.includes("phone"),
  });
  const errors = await boot(page, "#sources/precip");
  await page
    .locator("#sources-title")
    .waitFor({ state: "visible", timeout: 20000 });
  await page.waitForTimeout(1500);
  await shot(page, name);
  if (errors.length) console.log(name, "errors", errors);
  await page.close();
}

// The GPM satellite card is new, so there is no before shot of it.
if (phase === "after") {
  for (const [name, viewport] of [
    ["gpm-desktop", { width: 1440, height: 900 }],
    ["gpm-phone", { width: 390, height: 844 }],
  ]) {
    const page = await browser.newPage({
      viewport,
      hasTouch: name.includes("phone"),
    });
    const errors = await boot(page, "#sources/gpm");
    await page.locator("#sources-title").waitFor({ state: "visible" });
    await page.waitForTimeout(800);
    await shot(page, name);
    if (errors.length) console.log(name, "errors", errors);
    await page.close();
  }
}

await browser.close();
