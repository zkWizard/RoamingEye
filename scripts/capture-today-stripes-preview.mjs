// Before and after shots for Today's Earth sun-glint streaks.
// Usage: npm run dev, then
//   FRAME_PHASE=before node scripts/capture-today-stripes-preview.mjs
//   node scripts/capture-today-stripes-preview.mjs
// FRAME_VIEW=desktop-1440x900 or phone-390x844 limits one window.
// FRAME_SCENE=quake or iss limits one question.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { waitForNamedQuakeMarks } from "./wait-for-quake-marks.mjs";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const viewFilter = process.env.FRAME_VIEW ?? "all";
const sceneFilter = process.env.FRAME_SCENE ?? "all";
const outDir = "docs/today-stripes-preview";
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

const scenes = ["quake", "iss"].filter(
  (scene) => sceneFilter === "all" || scene === sceneFilter
);

async function boot(page) {
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
  });
  await page.goto(`http://127.0.0.1:${port}/`, {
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
  await page.locator(".view-card").first().waitFor({ state: "attached" });
}

async function ask(page, query, option) {
  const input = page.locator(".search__input");
  await input.click();
  await input.fill(query);
  const row = page.locator(".search__result", { hasText: option }).first();
  await row.waitFor({ state: "visible", timeout: 15_000 });
  await row.click();
}

async function settleQuake(page) {
  await page.waitForFunction(
    () => {
      const card = document.querySelector(".answer-card");
      if (!card || card.hidden) return false;
      const text = card.textContent ?? "";
      return /earthquake/i.test(text) && !/Checking/i.test(text);
    },
    null,
    { timeout: 45_000 }
  );
  await page.waitForFunction(
    () => /Today/.test(document.body.innerText),
    null,
    { timeout: 20_000 }
  );
}

async function settleIss(page) {
  await page.waitForFunction(
    () => {
      const answer = document.querySelector(".answer-card");
      const text = answer ? (answer.textContent ?? "") : "";
      const card = document.querySelector(".entity-card");
      const following =
        !!card && card.getAttribute("data-following") === "true";
      const named =
        /space station/i.test(text) && !/Finding the space station/i.test(text);
      return following || named;
    },
    null,
    { timeout: 60_000 }
  );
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
  while (tiles < 8 && Date.now() - started < 30_000) {
    await page.waitForTimeout(400);
  }
  // The sharp picture keeps arriving after the first tiles, and glare
  // fill reads the previous day before the tile is drawn. A shot in
  // that gap still shows the loading colour.
  await page.waitForTimeout(12000);
  page.off("response", onResponse);
  return tiles;
}

for (const view of views) {
  for (const scene of scenes) {
    const page = await browser.newPage({
      viewport: { width: view.width, height: view.height },
      deviceScaleFactor: 1,
    });
    await boot(page);
    if (scene === "quake") {
      await ask(
        page,
        "how many earthquakes today",
        "How many earthquakes today"
      );
      await settleQuake(page);
    } else {
      await ask(page, "where is the ISS now", "Where is the ISS now");
      await settleIss(page);
    }
    const tiles = await waitForPhoto(page);
    // The #1433 quake frames were saved once the photo had tiles, which
    // can be before the glow is on the globe and before a phone has
    // flown to the named group. Wait for the discs.
    const marks = scene === "quake" ? await waitForNamedQuakeMarks(page) : 0;
    const file = `${outDir}/${phase}-${scene}-${view.name}.jpg`;
    await page.screenshot({ path: file, type: "jpeg", quality: 76 });
    const state = await page.evaluate(() => {
      const card = document.querySelector(".answer-card");
      const station = document.querySelector(".entity-card");
      const status = document.querySelector("#timeline-status");
      const provenance = document.querySelector("#provenance");
      const pill = document.querySelector(".layer-selector__current");
      return {
        answer: (card?.textContent ?? "").replace(/\s+/g, " ").trim(),
        station: (station?.textContent ?? "").replace(/\s+/g, " ").trim(),
        status: (status?.textContent ?? "").replace(/\s+/g, " ").trim(),
        provenance: (provenance?.textContent ?? "").replace(/\s+/g, " ").trim(),
        pill: (pill?.textContent ?? "").replace(/\s+/g, " ").trim(),
      };
    });
    console.log(file, tiles, marks, JSON.stringify(state));
    await page.close();
  }
}

await browser.close();
