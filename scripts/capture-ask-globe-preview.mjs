// Regenerate docs/ask-globe-preview shots.
// Usage: npm run dev, then node scripts/capture-ask-globe-preview.mjs
// FRAME_PHASE=before writes before-*.jpg. The default is after.
// FRAME_PORT defaults to 5173.
// FRAME_VIEW=desktop-1440x900 or phone-390x844 limits the window.
// FRAME_SCENE=quake or chart limits the scene. The default is both.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const viewFilter = process.env.FRAME_VIEW ?? "all";
const sceneFilter = process.env.FRAME_SCENE ?? "all";
const outDir = "docs/ask-globe-preview";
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

const scenes = ["quake", "chart"].filter(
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
  if (await skip.isVisible()) await skip.click();
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
  await page.locator(".view-card").first().waitFor({ state: "attached" });
}

async function askQuakes(page) {
  const input = page.locator(".search__input");
  await input.click();
  await input.fill("how many earthquakes today");
  const row = page.locator(".search__result", {
    hasText: "How many earthquakes today",
  });
  await row.waitFor({ state: "visible", timeout: 15_000 });
  await input.press("Enter");
  await page.waitForFunction(
    () => {
      const card = document.querySelector(".answer-card");
      if (!(card instanceof window.HTMLElement) || card.hidden) return false;
      const text = card.textContent ?? "";
      return /earthquake/i.test(text) && !/Checking/i.test(text);
    },
    null,
    { timeout: 45_000 }
  );
}

async function settle(page, scene) {
  const wantPhoto = phase === "before";
  await page.waitForFunction(
    ({ photo, chart }) => {
      const label = document.querySelector(".today-earth-label");
      const labelOn =
        label instanceof window.HTMLElement &&
        !label.hidden &&
        /Satellite view/i.test(label.textContent ?? "");
      const quakes = document.querySelector('[data-overlay="quakes"]');
      const quakesOn = quakes?.getAttribute("aria-pressed") === "true";
      const probe = document.querySelector("#probe-panel");
      const probeOpen = probe?.classList.contains("is-open") ?? false;
      if (!quakesOn) return false;
      if (photo !== labelOn) return false;
      if (chart && probeOpen !== photo) return false;
      if (!chart && probeOpen) return false;
      return true;
    },
    { photo: wantPhoto, chart: scene === "chart" },
    { timeout: 30_000 }
  );
  await page.waitForTimeout(wantPhoto ? 3500 : 2500);
}

async function openChart(page) {
  await page.locator("#globe").focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction(
    () => document.querySelector("#probe-panel")?.classList.contains("is-open"),
    null,
    { timeout: 20_000 }
  );
  await page.waitForTimeout(800);
}

for (const view of views) {
  for (const scene of scenes) {
    const page = await browser.newPage({
      viewport: { width: view.width, height: view.height },
      deviceScaleFactor: 1,
    });
    await boot(page);
    if (scene === "chart") await openChart(page);
    await askQuakes(page);
    await settle(page, scene);
    const file = `${outDir}/${phase}-${scene}-${view.name}.jpg`;
    await page.screenshot({ path: file, type: "jpeg", quality: 72 });
    const state = await page.evaluate(() => {
      const label = document.querySelector(".today-earth-label");
      const labelText =
        label instanceof window.HTMLElement && !label.hidden
          ? (label.textContent ?? "").replace(/\s+/g, " ").trim()
          : "";
      const probe = document.querySelector("#probe-panel");
      const quakes = document.querySelector('[data-overlay="quakes"]');
      const pill = document.querySelector(".layer-selector__trigger");
      return {
        labelText,
        probeOpen: probe?.classList.contains("is-open") ?? false,
        quakesOn: quakes?.getAttribute("aria-pressed") === "true",
        pill: (pill?.textContent ?? "").replace(/\s+/g, " ").trim(),
      };
    });
    console.log(file, JSON.stringify(state));
    await page.close();
  }
}

await browser.close();
