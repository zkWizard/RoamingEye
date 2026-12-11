// Before and after shots for Weather now, Cyclones, and Active fires.
// Usage: npm run dev, then
//   LIVE_PHASE=before node scripts/capture-live-layers-polish-preview.mjs
// The default phase is after.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.LIVE_PHASE === "before" ? "before" : "after";
const shots = new Set(
  (process.env.LIVE_SHOTS ?? "weather,cyclones,empty,fires")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)
);
const outDir = "docs/live-layers-polish-preview";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

const views = [
  { name: "desktop-1440x900", width: 1440, height: 900 },
  { name: "phone-390x844", width: 390, height: 844 },
];

async function boot(page, url) {
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
  });
  await page.goto(url, { waitUntil: "domcontentloaded" });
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
    { timeout: 60000 }
  );
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
}

async function shot(page, name) {
  const path = `${outDir}/${phase}-${name}.png`;
  await page.screenshot({ path, timeout: 90000 });
  console.log(`wrote ${path}`);
}

async function freshPage(view) {
  return browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
  });
}

if (shots.has("weather"))
  for (const view of views) {
    const page = await freshPage(view);
    await boot(page, "http://127.0.0.1:5173/#do=layer:wind");
    await page.waitForSelector(".weather-readout:not([hidden])", {
      timeout: 30000,
    });
    await page.waitForTimeout(3500);
    await shot(page, `${view.name}-weather`);
    await page.close();
  }

if (shots.has("cyclones"))
  for (const view of views) {
    const page = await freshPage(view);
    await boot(
      page,
      "http://127.0.0.1:5173/?cyclonesPreview=1#lat=25&lon=-81&alt=1.15&do=layer:cyclones"
    );
    await page.waitForSelector(".cyclone-marker", { timeout: 20000 });
    await page.waitForTimeout(2500);
    await shot(page, `${view.name}-cyclones`);

    const marker = page.locator(".cyclone-marker:not([hidden])").first();
    const box = await marker.boundingBox();
    if (box) {
      await page.mouse.click(box.x + 18, box.y + box.height / 2);
      await page.waitForSelector(".entity-card:not([hidden])", {
        timeout: 8000,
      });
      await page.waitForTimeout(400);
      await shot(page, `${view.name}-cyclone-card`);
    } else {
      console.log(`no visible cyclone marker ${view.name}`);
    }
    await page.close();
  }

if (shots.has("empty"))
  for (const view of views) {
    const page = await freshPage(view);
    await boot(page, "http://127.0.0.1:5173/#do=layer:cyclones");
    await page
      .waitForSelector(".cyclones-empty:not([hidden])", { timeout: 20000 })
      .catch(() => null);
    await page.waitForTimeout(1200);
    await shot(page, `${view.name}-cyclones-empty`);
    await page.close();
  }

if (shots.has("fires"))
  for (const view of views) {
    const page = await freshPage(view);
    await boot(
      page,
      "http://127.0.0.1:5173/#lat=5&lon=20&alt=1.35&do=layer:fires"
    );
    await page
      .waitForFunction(
        () => {
          const detail = document.querySelector(
            '.toolbar__item[data-overlay="fires"] .toolbar__detail'
          );
          const text = detail?.textContent ?? "";
          // The menu line has no count. Wait until a number arrives so the
          // hot spots are on the globe before the picture.
          return /\d/.test(text) && /hot spot|outline|did not load/i.test(text);
        },
        null,
        { timeout: 45000 }
      )
      .catch(() => null);
    await page
      .waitForSelector(".live-key:not([hidden])", { timeout: 15000 })
      .catch(() => null);
    await page.waitForTimeout(2500);
    await shot(page, `${view.name}-fires`);

    const canvas = page.locator("#globe");
    const bounds = await canvas.boundingBox();
    let opened = false;
    if (bounds) {
      const xs = [0.42, 0.5, 0.58, 0.36, 0.64];
      const ys = [0.42, 0.5, 0.58, 0.36];
      for (const y of ys) {
        for (const x of xs) {
          await page.mouse.click(
            bounds.x + bounds.width * x,
            bounds.y + bounds.height * y
          );
          opened = await page
            .locator(".entity-card:not([hidden])")
            .isVisible()
            .catch(() => false);
          if (opened) break;
          await page.waitForTimeout(150);
        }
        if (opened) break;
      }
    }
    if (opened) {
      await page.waitForTimeout(400);
      await shot(page, `${view.name}-fire-card`);
    } else {
      console.log(`no fire card ${view.name}`);
    }
    await page.close();
  }

await browser.close();
