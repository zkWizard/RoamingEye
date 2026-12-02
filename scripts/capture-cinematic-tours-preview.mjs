// Regenerate docs/cinematic-tours-preview/*.
// Usage: npm run dev, then: node scripts/capture-cinematic-tours-preview.mjs before|after
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const URL = process.env.STORY_URL ?? "http://127.0.0.1:5173/";
const OUT_DIR = "docs/cinematic-tours-preview";
const PHASE = process.argv[2] === "after" ? "after" : "before";
const GL = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
];

async function snap(page, name) {
  const path = join(OUT_DIR, name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, await page.screenshot({ type: "png" }));
  console.log(`wrote ${path}`);
}

async function settle(page) {
  await page.waitForFunction(() => window.__APP_READY__ === true, null, {
    timeout: 90_000,
  });
  await page.waitForSelector("#loader.is-hidden", { timeout: 90_000 });
  await page.waitForTimeout(8000);
}

async function openStory(page) {
  await page.locator("#more-button").click();
  await page.locator("#stories-link").click();
  await page
    .locator(".stories__title")
    .filter({ hasText: "Canada's smoke summer" })
    .waitFor({ timeout: 20_000 });
  if (PHASE === "after") {
    await page
      .locator(".stories__caption")
      .filter({ hasText: "Holding over central Canada" })
      .waitFor({ timeout: 30_000 });
    // The shot is the settled view: imagery up, and no Retry chip left over
    // from a month the flight already left.
    await page.waitForFunction(
      () => {
        const retry = document.querySelector(".status-retry");
        const status = document.querySelector("#timeline-status");
        const failed = status?.textContent?.includes("failed") ?? false;
        return (!retry || retry.hidden) && !failed;
      },
      null,
      { timeout: 20_000 }
    );
    await page.waitForTimeout(900);
  } else {
    await page.waitForTimeout(650);
  }
}

async function shoot(browser, viewport, name) {
  const page = await browser.newPage({
    viewport,
    deviceScaleFactor: 1,
    isMobile: viewport.width < 500,
    hasTouch: viewport.width < 500,
  });
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
  });
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await settle(page);
  await openStory(page);
  await snap(page, name);
  await page.close();
}

const browser = await chromium.launch({ args: GL });
await shoot(
  browser,
  { width: 1440, height: 900 },
  `${PHASE}-desktop-1440x900.png`
);
await shoot(browser, { width: 390, height: 844 }, `${PHASE}-phone-390x844.png`);
await browser.close();
