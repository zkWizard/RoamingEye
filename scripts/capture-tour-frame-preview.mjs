// Regenerate docs/tour-frame-preview shots.
// Usage: npm run dev, then node scripts/capture-tour-frame-preview.mjs
// FRAME_PHASE=before writes before-*.png. The default is after.
// FRAME_NAME=saharan-dust,fires-california limits the set.
// FRAME_VIEW=desktop-1440x900 or phone-390x844 limits the window.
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
const outDir = "docs/tour-frame-preview";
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
}

const views = [
  { name: "desktop-1440x900", width: 1440, height: 900 },
  { name: "phone-390x844", width: 390, height: 844 },
].filter((view) => viewFilter === "all" || view.name === viewFilter);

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
  { name: "wind-texas", query: "wind over Texas", pick: "Wind over Texas" },
];

const stories = [
  { name: "canada-smoke", id: "canada-smoke-2023", stops: 4 },
  { name: "amazon", id: "amazon-burning-season-2020", stops: 4 },
  { name: "saharan-dust", id: "saharan-dust-2020", stops: 4 },
  { name: "black-summer", id: "black-summer-2019", stops: 4 },
  { name: "sahel", id: "sahel-monsoon-2024", stops: 4 },
  { name: "northern-snow", id: "northern-snow-2023", stops: 4 },
  { name: "arctic-ice", id: "arctic-ice", stops: 4 },
];

function wanted(name) {
  return nameFilter.size === 0 || nameFilter.has(name);
}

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
  await page.waitForTimeout(500);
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
    await page.waitForTimeout(8000);
  } else {
    console.log(`missing row ${action.pick} ${view.name}`);
  }
  const path = `${outDir}/${phase}-${view.name}-${action.name}.png`;
  await page.screenshot({ path, timeout: 60000 });
  console.log(`wrote ${path}`);
  await page.close();
}

async function captionOf(page) {
  return page.evaluate(() => {
    const nodes = [
      ...document.querySelectorAll(
        ".stories__caption, .stories__expand-caption"
      ),
    ];
    for (const el of nodes) {
      if (!(el instanceof window.HTMLElement) || el.hidden) continue;
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const text = el.textContent?.trim() ?? "";
      if (text) return text;
    }
    return "";
  });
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
  const intro = page.locator("#intro-skip");
  if (await intro.isVisible().catch(() => false)) await intro.click();
  // Click Pause in the page as soon as the tour is actually moving.
  // A click before the player exists is ignored, and the flight would
  // walk past the first stop while this script was still waiting.
  await page.waitForFunction(
    () => {
      if (document.querySelector('button[title="Resume the tour"]'))
        return true;
      const pause = document.querySelector('button[title="Pause the tour"]');
      const caption = document.querySelector(".stories__caption");
      if (!(pause instanceof window.HTMLButtonElement)) return false;
      if (!(caption instanceof window.HTMLElement) || caption.hidden)
        return false;
      if (!caption.textContent?.trim()) return false;
      pause.click();
      return false;
    },
    null,
    { timeout: 40000 }
  );
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });

  for (let stop = 1; stop <= story.stops; stop++) {
    await page.waitForTimeout(stop === 1 ? 3500 : 1800);
    const path = `${outDir}/${phase}-${view.name}-${story.name}-stop-${stop}.png`;
    await page.screenshot({ path, timeout: 60000 });
    const caption = await captionOf(page);
    console.log(`wrote ${path} :: ${caption}`);
    if (stop === story.stops) break;
    const skip = page.locator('button[title="Skip to the next part"]');
    const disabled = await skip
      .getAttribute("aria-disabled")
      .catch(() => "true");
    if (disabled === "true") break;
    const before = caption;
    await skip.click();
    await page
      .waitForFunction(
        (previous) => {
          const nodes = [
            ...document.querySelectorAll(
              ".stories__caption, .stories__expand-caption"
            ),
          ];
          return nodes.some((el) => {
            if (!(el instanceof window.HTMLElement) || el.hidden) return false;
            const text = el.textContent?.trim() ?? "";
            return text.length > 0 && text !== previous;
          });
        },
        before,
        { timeout: 8000 }
      )
      .catch(() => {});
  }
  await page.close();
}

for (const view of views) {
  if (kind === "all" || kind === "asks") {
    for (const action of asks) {
      if (!wanted(action.name)) continue;
      await shootAsk(view, action);
    }
  }
  if (kind === "all" || kind === "stories") {
    for (const story of stories) {
      if (!wanted(story.name)) continue;
      await shootStory(view, story);
    }
  }
}

await browser.close();
