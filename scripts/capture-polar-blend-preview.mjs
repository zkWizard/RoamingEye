// Before and after shots for the winter polar-night edge on Today's Earth.
// Usage: npm run dev, then
//   FRAME_PHASE=before node scripts/capture-polar-blend-preview.mjs
//   node scripts/capture-polar-blend-preview.mjs
// FRAME_VIEW=desktop-1440x900 or phone-390x844 limits one window.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { waitForNamedQuakeMarks } from "./wait-for-quake-marks.mjs";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const viewFilter = process.env.FRAME_VIEW ?? "all";
const outDir = "docs/polar-blend-preview";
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
  while (tiles < 8 && Date.now() - started < 40_000) {
    await page.waitForTimeout(400);
  }
  await page.waitForTimeout(14000);
  page.off("response", onResponse);
  return tiles;
}

for (const view of views) {
  const page = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
  });
  await boot(page);
  await ask(page, "how many earthquakes today", "How many earthquakes today");
  await settleQuake(page);
  const tiles = await waitForPhoto(page);
  const marks = await waitForNamedQuakeMarks(page);
  const file = `${outDir}/${phase}-quake-${view.name}.jpg`;
  await page.screenshot({ path: file, type: "jpeg", quality: 82 });
  const state = await page.evaluate(() => {
    const card = document.querySelector(".answer-card");
    const pill = document.querySelector(".layer-selector__current");
    return {
      answer: (card?.textContent ?? "").replace(/\s+/g, " ").trim(),
      pill: (pill?.textContent ?? "").replace(/\s+/g, " ").trim(),
      hash: window.location.hash,
    };
  });
  console.log(file, tiles, marks, JSON.stringify(state));
  await page.close();
}

await browser.close();
