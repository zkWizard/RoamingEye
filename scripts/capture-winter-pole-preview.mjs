// Before and after shots for the winter north pole on Today's Earth.
// Usage: npm run dev, then
//   FRAME_PHASE=before node scripts/capture-winter-pole-preview.mjs
//   node scripts/capture-winter-pole-preview.mjs
// FRAME_VIEW=desktop-1440x900 or phone-390x844 limits one window.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const viewFilter = process.env.FRAME_VIEW ?? "all";
const outDir = "docs/winter-pole-preview";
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
].filter((view) => viewFilter === "all" || view.name === viewFilter);

function poleHash(lat, view) {
  // A phone boot pulls any view farther than 1.2 radii back to the whole
  // globe. Stay inside that so the pole stays in frame.
  const alt = view.name.startsWith("phone") ? "0.85" : "1.70";
  return `#lat=${lat}&lon=0&alt=${alt}&pitch=0&do=layer:today-earth`;
}

async function boot(page, hash) {
  page.on("pageerror", (err) => console.log("pageerror", err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error" || msg.type() === "warning") {
      console.log(msg.type(), msg.text().slice(0, 400));
    }
  });
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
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
    { timeout: 45_000 }
  );
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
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
  while (tiles < 6 && Date.now() - started < 40_000) {
    await page.waitForTimeout(400);
  }
  await page.waitForTimeout(14_000);
  page.off("response", onResponse);
  return tiles;
}

async function shot(page, view, name) {
  const file = `${outDir}/${phase}-${name}-${view.name}.jpg`;
  await page.screenshot({ path: file, type: "jpeg", quality: 82 });
  const state = await page.evaluate(() => {
    const label = document.querySelector("#today-earth-label");
    const pill = document.querySelector(".layer-selector__current");
    return {
      label: (label?.textContent ?? "").replace(/\s+/g, " ").trim(),
      pill: (pill?.textContent ?? "").replace(/\s+/g, " ").trim(),
      hash: window.location.hash,
    };
  });
  console.log(file, JSON.stringify(state));
}

for (const view of views) {
  const north = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
  });
  await boot(north, poleHash(88, view));
  const northTiles = await waitForPhoto(north);
  console.log("north tiles", view.name, northTiles);
  await shot(north, view, "north");
  await north.close();

  const south = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
  });
  await boot(south, poleHash(-88, view));
  const southTiles = await waitForPhoto(south);
  console.log("south tiles", view.name, southTiles);
  await shot(south, view, "south");
  await south.close();
}

if (viewFilter === "all" || viewFilter === "phone-390x844") {
  const phone = views.find((view) => view.name === "phone-390x844");
  if (phone) {
    const page = await browser.newPage({
      viewport: { width: phone.width, height: phone.height },
      deviceScaleFactor: 1,
    });
    await boot(page, "#do=layer:today-earth");
    const input = page.locator(".search__input");
    await input.click();
    await input.fill("where is the ISS now");
    const row = page
      .locator(".search__result", { hasText: "Where is the ISS now" })
      .first();
    await row.waitFor({ state: "visible", timeout: 15_000 });
    await row.click();
    await page.waitForFunction(
      () => {
        const card = document.querySelector(".answer-card");
        const text = card?.textContent ?? "";
        return /space station/i.test(text) && !/Checking/i.test(text);
      },
      null,
      { timeout: 45_000 }
    );
    await waitForPhoto(page);
    await page.waitForTimeout(4000);
    await shot(page, phone, "iss");
    await page.close();
  }
}

await browser.close();
