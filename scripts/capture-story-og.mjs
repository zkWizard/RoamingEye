// Capture branded 1200x630 Open Graph images from the real globe views.
// Usage: start the dev server, then: node scripts/capture-story-og.mjs
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { STORY_PAGES } from "./story-pages.mjs";

const base = process.env.CARD_URL ?? "http://127.0.0.1:5173";
const outDir = "public/og";
await mkdir(outDir, { recursive: true });

const STORY_NEXT = {
  "arctic-ice": 2,
  "sahel-summer-rains": 1,
  "canada-smoke-2023": 2,
};

const SCIENCE_LAYER = {
  "houston-vs-austin-rainfall": "Rain",
  "canada-smoke-2023": "Smoke",
};

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

async function ready(page) {
  await page.waitForFunction(() => window.__APP_READY__ === true, null, {
    timeout: 45_000,
  });
  await page.waitForSelector("#loader.is-hidden", {
    timeout: 45_000,
    state: "attached",
  });
}

async function hideClutter(page) {
  await page.addStyleTag({
    content: `
      .explore, #toolbar, .search, .discover-open, .happening-now,
      .surprise-me, .tours-open, #actions, .guess-where-button,
      .wonders-toggle, .northern-lights-open, .day-night-toggle,
      .near-here, .place-insights, .drag-hint, .globe-hint, .tilt-dock {
        display: none !important;
      }
    `,
  });
}

async function currentLayer(page) {
  return (
    (await page.locator(".layer-selector__current").textContent()) ?? ""
  ).trim();
}

async function waitForScience(page, needle, timeoutMs = 20_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const layer = await currentLayer(page);
    if (layer.includes(needle)) return layer;
    await page.waitForTimeout(300);
  }
  return currentLayer(page);
}

async function zoomOutUntilScience(page, needle) {
  const canvas = page.locator("#globe");
  await canvas.hover({ position: { x: 740, y: 250 } });
  for (let i = 0; i < 10; i++) {
    const layer = await currentLayer(page);
    if (layer.includes(needle)) {
      await page.waitForTimeout(1800);
      return layer;
    }
    await page.mouse.wheel(0, 280);
    await page.waitForTimeout(400);
  }
  const layer = await waitForScience(page, needle, 8_000);
  if (!layer.includes(needle)) {
    throw new Error(`still showing "${layer}" after zooming out for ${needle}`);
  }
  return layer;
}

async function waitForStoryView(page, story) {
  if (story.hash.startsWith("story=")) {
    await page.waitForSelector(".stories__title", { timeout: 30_000 });
    const clicks = STORY_NEXT[story.slug] ?? 0;
    for (let i = 0; i < clicks; i++) {
      await page.locator(".stories__next").click();
      await page.waitForTimeout(
        story.slug === "canada-smoke-2023" ? 700 : 1400
      );
    }
    const pause = page.locator(".stories__card button", { hasText: "Pause" });
    if (await pause.count()) await pause.first().click();
  } else if (story.hash.startsWith("q=")) {
    await page.waitForSelector(".place-compare__title", { timeout: 45_000 });
    await page.waitForFunction(
      () => {
        const text =
          document.querySelector(".place-compare")?.textContent ?? "";
        return /\d+\s*mm/.test(text) && !/Reading Houston/.test(text);
      },
      null,
      { timeout: 90_000 }
    );
  } else {
    await page.waitForSelector(".compare-divider.is-visible", {
      timeout: 45_000,
    });
    await page.waitForTimeout(4000);
  }

  const needle = SCIENCE_LAYER[story.slug];
  if (needle === "Rain") {
    await page.waitForTimeout(1500);
    const layer = await zoomOutUntilScience(page, needle);
    console.log(`${story.slug} layer: ${layer}`);
  } else if (needle === "Smoke") {
    const layer = await waitForScience(page, needle, 4_000);
    console.log(`${story.slug} layer: ${layer}`);
    if (!layer.includes(needle)) {
      throw new Error(`Canada story never showed smoke, saw "${layer}"`);
    }
  } else if (story.hash.startsWith("story=")) {
    await page.waitForTimeout(3500);
  }
}

const only = process.env.STORY_SLUG;
const pages = only
  ? STORY_PAGES.filter((story) => story.slug === only)
  : STORY_PAGES;
if (!pages.length) throw new Error(`unknown STORY_SLUG ${only}`);

for (const story of pages) {
  let captured = false;
  let lastError = null;
  for (let attempt = 1; attempt <= 3 && !captured; attempt++) {
    const context = await browser.newContext({
      viewport: { width: 1200, height: 630 },
      deviceScaleFactor: 1,
    });
    await context.addInitScript(() => {
      window.localStorage.setItem("roamingeye:stories-welcome", "done");
    });
    const page = await context.newPage();
    try {
      await page.goto(`${base}/#${story.hash}`, {
        waitUntil: "domcontentloaded",
      });
      await ready(page);
      await waitForStoryView(page, story);
      await hideClutter(page);
      await page.waitForTimeout(250);
      await page.evaluate((heading) => {
        const bar = document.createElement("div");
        bar.setAttribute("data-og-brand", "1");
        bar.style.cssText = [
          "position:fixed",
          "left:0",
          "right:0",
          "bottom:0",
          "height:108px",
          "z-index:80",
          "pointer-events:none",
          "display:flex",
          "align-items:flex-end",
          "padding:0 28px 20px",
          "background:linear-gradient(transparent, rgba(5,7,13,0.92) 48%)",
          "color:#f4f7fb",
          "font:650 28px/1.2 Segoe UI, system-ui, sans-serif",
        ].join(";");
        bar.innerHTML = `<div><div style="color:#7eb6ff;font-size:14px;letter-spacing:.08em;text-transform:uppercase;margin-bottom:4px">RoamingEye</div><div>${heading}</div></div>`;
        document.body.append(bar);
      }, story.heading);
      const file = `${outDir}/${story.slug}.jpg`;
      await page.screenshot({ path: file, type: "jpeg", quality: 80 });
      console.log(`captured ${file} (attempt ${attempt})`);
      captured = true;
    } catch (err) {
      lastError = err;
      console.warn(`${story.slug} attempt ${attempt} failed: ${String(err)}`);
    }
    await context.close();
  }
  if (!captured) throw lastError;
}

await browser.close();
