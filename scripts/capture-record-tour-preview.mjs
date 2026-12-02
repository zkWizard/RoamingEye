// Regenerate docs/record-tour-preview/*.
// Usage: npm run dev, then:
//   node scripts/capture-record-tour-preview.mjs before|after|recording
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const URL = process.env.STORY_URL ?? "http://127.0.0.1:5173/";
const OUT_DIR = "docs/record-tour-preview";
const PHASE = process.argv[2] ?? "before";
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

async function waitForCleanFrame(page) {
  // Imagery up, and no Retry chip left over from a month the flight already left.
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
}

async function openStory(page) {
  await page.locator("#more-button").click();
  await page.locator("#stories-link").click();
  await page
    .locator(".stories__title")
    .filter({ hasText: "Canada's smoke summer" })
    .waitFor({ timeout: 20_000 });
  await page.waitForTimeout(1200);
  await waitForCleanFrame(page);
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
  if (PHASE === "recording") {
    await page.locator(".stories__record").click();
    await page
      .locator(".stories__status")
      .filter({ hasText: "shot 2 of" })
      .waitFor({ timeout: 30_000 });
    // The months keep moving. Snap on the first frame where the picture is
    // up and the Retry chip is gone, in the same turn as the check.
    await page.waitForFunction(
      () => {
        const retry = document.querySelector(".status-retry");
        const status = document.querySelector("#timeline-status");
        const recording = document.querySelector(".stories__recording");
        const failed = status?.textContent?.includes("failed") ?? false;
        const clean = (!retry || retry.hidden) && !failed;
        const still = recording && !recording.hidden;
        return clean && still;
      },
      null,
      { timeout: 25_000 }
    );
  }
  await snap(page, name);
  await page.close();
}

const browser = await chromium.launch({ args: GL });
const prefix = PHASE === "recording" ? "recording" : PHASE;
await shoot(
  browser,
  { width: 1440, height: 900 },
  `${prefix}-desktop-1440x900.png`
);
await shoot(
  browser,
  { width: 390, height: 844 },
  `${prefix}-phone-390x844.png`
);
await browser.close();
