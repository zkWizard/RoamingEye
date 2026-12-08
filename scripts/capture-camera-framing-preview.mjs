// Regenerate docs/camera-framing-preview shots.
// Usage: npm run dev, then node scripts/capture-camera-framing-preview.mjs
// FRAME_PHASE=before writes before-*.png. The default is after.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const kind = process.env.FRAME_KIND ?? "all";
const viewFilter = process.env.FRAME_VIEW ?? "all";
const nameFilter = new Set(
  (process.env.FRAME_NAME ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)
);
const outDir = "docs/camera-framing-preview";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

async function boot(page) {
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
  });
  await page.goto("http://127.0.0.1:5173/", { waitUntil: "domcontentloaded" });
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
    { timeout: 90000 }
  );
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
  await page.waitForTimeout(500);
}

const views = [
  { name: "desktop-1440x900", width: 1440, height: 900 },
  { name: "phone-390x844", width: 390, height: 844 },
];

const asks = [
  {
    name: "fires-california",
    query: "fires in California",
    pick: "Fires in California",
  },
  {
    name: "quakes-japan",
    query: "quakes in Japan",
    pick: "Earthquakes in Japan",
  },
  {
    name: "wind-texas",
    query: "wind over Texas",
    pick: "Wind over Texas",
  },
  {
    name: "fires-australia",
    query: "fires in Australia",
    pick: "Fires in Australia",
  },
];

const stories = [
  {
    name: "canada-smoke",
    id: "canada-smoke-2023",
    caption: "Holding over central Canada",
  },
  {
    name: "amazon",
    id: "amazon-burning-season-2020",
    caption: "Holding over the Amazon",
  },
  {
    name: "saharan-dust",
    id: "saharan-dust-2020",
    caption: "Holding over the ocean",
  },
  {
    name: "black-summer",
    id: "black-summer-2019",
    caption: "Holding over the southeast",
  },
  {
    name: "sahel",
    id: "sahel-monsoon-2024",
    caption: "Holding over the Sahel",
  },
  {
    name: "northern-snow",
    id: "northern-snow-2023",
    caption: "Holding over northern Eurasia",
  },
  {
    name: "arctic-ice",
    id: "arctic-ice",
    caption: "Holding over the Arctic Ocean",
  },
];

async function shootAsk(view, action) {
  const page = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
    isMobile: view.width < 500,
    hasTouch: view.width < 500,
  });
  await boot(page);
  const input = page.locator(".search__input");
  await input.click();
  await input.fill(action.query);
  await page.waitForTimeout(400);
  const row = page
    .locator(".search__result-name", { hasText: action.pick })
    .first();
  if (await row.isVisible().catch(() => false)) {
    await row.click();
    await page.waitForFunction(
      () => window.location.hash.includes("lat="),
      null,
      {
        timeout: 20000,
      }
    );
    // The camera lands first. The daily photo keeps filling in after that.
    await page.waitForTimeout(9000);
  } else {
    console.log(`missing row ${action.pick} ${view.name}`);
  }
  const path = `${outDir}/${phase}-${view.name}-${action.name}.png`;
  await page.screenshot({ path, timeout: 60000 });
  console.log(`wrote ${path}`);
  await page.close();
}

async function shootStory(view, story) {
  const page = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
    isMobile: view.width < 500,
    hasTouch: view.width < 500,
  });
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
  });
  await page.goto(`http://127.0.0.1:5173/#story=${story.id}`, {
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
    { timeout: 90000 }
  );
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.waitForFunction(
    (text) =>
      [
        ...document.querySelectorAll(
          ".stories__caption, .stories__expand-caption"
        ),
      ].some((el) => {
        if (!(el instanceof window.HTMLElement) || el.hidden) return false;
        if (!el.textContent?.includes(text)) return false;
        const style = window.getComputedStyle(el);
        return style.display !== "none" && style.visibility !== "hidden";
      }),
    story.caption,
    { timeout: 40000 }
  );
  const pause = page.getByRole("button", { name: "Pause" });
  if (await pause.isVisible().catch(() => false)) await pause.click();
  await page.waitForTimeout(1200);
  const path = `${outDir}/${phase}-${view.name}-${story.name}.png`;
  await page.screenshot({ path, timeout: 60000 });
  console.log(`wrote ${path}`);
  await page.close();
}

for (const view of views) {
  if (viewFilter !== "all" && !view.name.startsWith(viewFilter)) continue;
  if (kind === "all" || kind === "asks") {
    for (const action of asks) {
      if (nameFilter.size > 0 && !nameFilter.has(action.name)) continue;
      await shootAsk(view, action);
    }
  }
  if (kind === "all" || kind === "stories") {
    for (const story of stories) {
      if (nameFilter.size > 0 && !nameFilter.has(story.name)) continue;
      await shootStory(view, story);
    }
  }
}

await browser.close();
