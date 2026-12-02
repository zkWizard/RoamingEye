// Before/after frames for wide-zoom coastlines.
// Usage: node scripts/capture-coast-lod-preview.mjs before|after
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const PHASE = process.argv[2] === "after" ? "after" : "before";
const URL = process.env.APP_URL ?? "http://127.0.0.1:5173/";
const OUT = "docs/coast-lod-preview";
const GL = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
];

function file(name) {
  return join(OUT, `${PHASE}-${name}.png`);
}

async function snap(page, name) {
  const path = file(name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, await page.screenshot({ type: "png" }));
  console.log("wrote", path);
}

async function boot(page, hash) {
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
    window.localStorage.setItem("roamingeye:time-hint", "1");
  });
  await page.goto(URL + hash, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__APP_READY__ === true, null, {
    timeout: 90_000,
  });
  await page.waitForSelector("#loader.is-hidden", { timeout: 90_000 });
}

async function shoot(browser, viewport, hash, name, afterBoot) {
  const page = await browser.newPage({
    viewport,
    deviceScaleFactor: 1,
    isMobile: viewport.width < 500,
    hasTouch: viewport.width < 500,
  });
  await boot(page, hash);
  if (afterBoot) await afterBoot(page);
  await page.waitForTimeout(1500);
  await snap(page, name);
  await page.close();
}

async function storyFrame(page) {
  await page.locator(".stories__caption").waitFor({ timeout: 20_000 });
  // Restart so the wait begins at shot 1, not whatever the boot already reached.
  await page.getByRole("button", { name: "Replay" }).click();
  await page
    .locator(".stories__caption")
    .filter({ hasText: "Spring over the northern forest" })
    .waitFor({ timeout: 15_000 });
  await page
    .locator(".stories__caption")
    .filter({ hasText: "Holding over central Canada" })
    .waitFor({ timeout: 30_000 });
  // Ease-out has mostly arrived. The shot lasts 4.8s, so this stays on it.
  await page.waitForTimeout(2000);
}

const browser = await chromium.launch({ args: GL });
const desktop = { width: 1440, height: 900 };
const phone = { width: 390, height: 844 };

await shoot(
  browser,
  desktop,
  "#story=canada-smoke-2023",
  "canada-desktop-1440x900",
  storyFrame
);
await shoot(
  browser,
  phone,
  "#story=canada-smoke-2023",
  "canada-phone-390x844",
  storyFrame
);

// A little tilt keeps the phone from pulling this wide view back to Africa.
const ocean = "#layer=sst&t=2024-08&lat=42&lon=-32&alt=1.85&pitch=24&hdg=8";
await shoot(browser, desktop, ocean, "ocean-desktop-1440x900", async (page) => {
  await page.waitForTimeout(7000);
});
await shoot(browser, phone, ocean, "ocean-phone-390x844", async (page) => {
  await page.waitForTimeout(7000);
});

const coast = "#layer=ndvi&t=2024-06&lat=68.4&lon=16.2&alt=0.32";
await shoot(browser, desktop, coast, "coast-desktop-1440x900", async (page) => {
  await page.waitForTimeout(7000);
});
await shoot(browser, phone, coast, "coast-phone-390x844", async (page) => {
  await page.waitForTimeout(7000);
});

await browser.close();
console.log("done", PHASE);
