// Before and after shots for Active fires dot size and the Today's Earth
// wrap at 180 degrees. Usage: npm run dev, then
//   FRAME_PHASE=before node scripts/capture-fire-seam-preview.mjs
//   node scripts/capture-fire-seam-preview.mjs
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const outDir = "docs/fire-seam-preview";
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

function fireGlobal(view) {
  // A phone boot pulls any camera farther than 2.2 radii back to the
  // whole globe unless the view is tilted. A small pitch keeps Africa
  // centered on that wide view.
  if (view.name.startsWith("phone")) {
    return "#lat=2&lon=22&alt=2.05&pitch=18&hdg=0&do=layer:fires";
  }
  return "#lat=2&lon=22&alt=2.2&pitch=0&do=layer:fires";
}

function fireClose(view) {
  const alt = view.name.startsWith("phone") ? "0.42" : "0.5";
  return `#lat=6&lon=25&alt=${alt}&pitch=0&do=layer:fires`;
}

function pole(view) {
  // Look north along 180 degrees so the wrap runs up the middle of the
  // frame toward the pole. Pitch keeps a phone from snapping back to Africa.
  const alt = view.name.startsWith("phone") ? "0.92" : "1.25";
  const lat = view.name.startsWith("phone") ? "76" : "70";
  const pitch = view.name.startsWith("phone") ? "34" : "36";
  return `#lat=${lat}&lon=180&alt=${alt}&pitch=${pitch}&hdg=0&do=layer:today-earth`;
}

async function boot(page, hash) {
  page.on("pageerror", (err) => console.log("pageerror", err.message));
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
    window.localStorage.setItem("roamingeye:theme", "dark");
  });
  await page.goto(`http://127.0.0.1:${port}/${hash}`, {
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
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
}

async function waitForFires(page) {
  await page
    .waitForFunction(
      () => {
        const detail = document.querySelector(
          '.toolbar__item[data-overlay="fires"] .toolbar__detail'
        );
        const text = detail?.textContent ?? "";
        return /\d/.test(text) && /hot spot|outline|did not load/i.test(text);
      },
      null,
      { timeout: 50_000 }
    )
    .catch(() => null);
  await page.waitForTimeout(2800);
}

async function waitForPhoto(page) {
  const started = Date.now();
  let tiles = 0;
  const onResponse = (res) => {
    if (res.url().includes("CorrectedReflectance_TrueColor") && res.ok()) {
      tiles += 1;
    }
  };
  page.on("response", onResponse);
  while (tiles < 8 && Date.now() - started < 45_000) {
    await page.waitForTimeout(400);
  }
  await page.waitForTimeout(16_000);
  page.off("response", onResponse);
  return tiles;
}

async function shot(page, view, name) {
  const file = `${outDir}/${phase}-${name}-${view.name}.png`;
  await page.screenshot({ path: file, timeout: 90_000 });
  const state = await page.evaluate(() => {
    const detail = document.querySelector(
      '.toolbar__item[data-overlay="fires"] .toolbar__detail'
    );
    const label = document.querySelector("#today-earth-label");
    return {
      hash: window.location.hash,
      fires: (detail?.textContent ?? "").replace(/\s+/g, " ").trim(),
      today: (label?.textContent ?? "").replace(/\s+/g, " ").trim(),
    };
  });
  console.log(file, JSON.stringify(state));
}

for (const view of views) {
  const global = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });
  await boot(global, fireGlobal(view));
  await waitForFires(global);
  await shot(global, view, "fires-global");
  await global.close();

  const close = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });
  await boot(close, fireClose(view));
  await waitForFires(close);
  await shot(close, view, "fires-close");
  await close.close();

  const north = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });
  await boot(north, pole(view));
  const tiles = await waitForPhoto(north);
  console.log("pole tiles", view.name, tiles);
  await shot(north, view, "pole");
  await north.close();
}

await browser.close();
