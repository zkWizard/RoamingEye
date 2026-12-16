// Before and after shots for the plain controls pass.
// Desktop 1440x900, phone 390x844. Dark theme. Welcome skipped.
// FRAME_PHASE=before|after  FRAME_PORT=5173
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "after" ? "after" : "before";
const port = process.env.FRAME_PORT ?? "5173";
const outDir = "docs/shots/plain-controls";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

const HASH = "#layer=ndvi&lat=12&lon=-30&alt=2.2";

async function boot(width, height) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
    window.localStorage.setItem("roamingeye:theme", "dark");
  });
  await page.goto(`http://127.0.0.1:${port}/${HASH}`, {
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
    { timeout: 60_000 }
  );
  await page.waitForTimeout(8000);
  return page;
}

async function shot(page, name) {
  const path = `${outDir}/${phase}-${name}.jpg`;
  await page.screenshot({ path, type: "jpeg", quality: 80 });
  console.log(path);
  await page.close();
}

{
  const page = await boot(1440, 900);
  await page.locator(".layer-selector__trigger").click();
  await page.waitForSelector(".layer-selector__panel.is-open");
  await page.waitForTimeout(400);
  await shot(page, "layers-desk");
}

{
  const page = await boot(390, 844);
  await page.locator(".layer-selector__trigger").click();
  await page.waitForSelector(".layer-selector__panel.is-open");
  await page.waitForTimeout(400);
  await shot(page, "layers-phone");
}

{
  const page = await boot(1440, 900);
  const before = await page.locator(".timeline__readout").innerText();
  await page.locator(".timeline__play").click();
  await page.waitForFunction(
    (start) =>
      document.querySelector(".timeline__readout")?.textContent !== start,
    before,
    { timeout: 20_000 }
  );
  await page.waitForTimeout(600);
  await shot(page, "play-desk");
}

{
  const page = await boot(390, 844);
  const before = await page.locator(".timeline__readout").innerText();
  await page.locator(".timeline__play").click();
  await page.waitForFunction(
    (start) =>
      document.querySelector(".timeline__readout")?.textContent !== start,
    before,
    { timeout: 20_000 }
  );
  await page.waitForTimeout(600);
  await shot(page, "play-phone");
}

{
  const page = await boot(1440, 900);
  await page.locator("#hud-info").click();
  await page.waitForTimeout(500);
  await shot(page, "legend-desk");
}

{
  const page = await boot(1440, 900);
  const settings = page.locator(".toolbar__fold--settings > summary");
  await settings.click();
  await page.waitForTimeout(400);
  await shot(page, "settings-desk");
}

{
  const page = await boot(390, 844);
  await page.locator("#more-button").click();
  await page.locator("#map-overlays-link").click();
  await page.waitForSelector("#toolbar.toolbar:not(.is-collapsed)");
  await page.locator(".toolbar__fold--settings > summary").click();
  await page.waitForTimeout(400);
  await shot(page, "settings-phone");
}

await browser.close();
