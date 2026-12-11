// Before and after shots for Today's Earth ocean colour.
// Usage: npm run dev, then
//   FRAME_PHASE=before node scripts/capture-ocean-glare-preview.mjs
//   node scripts/capture-ocean-glare-preview.mjs
// FRAME_VIEW=desktop-1440x900 or phone-390x844 limits one window.
// FRAME_SCENE=home or quake limits one picture.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { waitForNamedQuakeMarks } from "./wait-for-quake-marks.mjs";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const viewFilter = process.env.FRAME_VIEW ?? "all";
const sceneFilter = process.env.FRAME_SCENE ?? "all";
const outDir = "docs/ocean-glare-preview";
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

const scenes = ["home", "quake"].filter(
  (scene) => sceneFilter === "all" || scene === sceneFilter
);

async function boot(page, hash) {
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
    const hash = scene === "home" ? "#do=layer:today-earth" : "";
    await boot(page, hash);
    if (scene === "quake") {
      await ask(
        page,
        "how many earthquakes today",
        "How many earthquakes today"
      );
      await settleQuake(page);
    } else {
      await page.waitForFunction(
        () => /Today/.test(document.body.innerText),
        null,
        { timeout: 20_000 }
      );
    }
    const tiles = await waitForPhoto(page);
    const marks = scene === "quake" ? await waitForNamedQuakeMarks(page) : 0;
    const file = `${outDir}/${phase}-${scene}-${view.name}.jpg`;
    await page.screenshot({ path: file, type: "jpeg", quality: 90 });
    const state = await page.evaluate(() => {
      const card = document.querySelector(".answer-card");
      const pill = document.querySelector(".layer-selector__current");
      const close = document.querySelector(".entity-card__close");
      const ring = close ? getComputedStyle(close) : null;
      return {
        answer: (card?.textContent ?? "").replace(/\s+/g, " ").trim(),
        pill: (pill?.textContent ?? "").replace(/\s+/g, " ").trim(),
        closeFocused: document.activeElement === close,
        closeOutline: ring
          ? `${ring.outlineStyle} ${ring.outlineWidth} ${ring.outlineColor}`
          : "",
      };
    });
    console.log(file, tiles, marks, JSON.stringify(state));
    await page.close();
  }
}

await browser.close();
