// Regenerate docs/command-bar-preview/* for the search command bar.
// Usage: npm run dev, then: node scripts/capture-command-bar-preview.mjs
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const URL = process.env.COMMAND_BAR_URL ?? "http://localhost:5173/";
const OUT_DIR = "docs/command-bar-preview";
const GL = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
];

async function snap(page, name) {
  const path = join(OUT_DIR, name);
  mkdirSync(dirname(path), { recursive: true });
  await page.locator(".search__field").scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  // Include the actions pill so a chip sitting on Draw region / Compare /
  // Share view is visible in the frame, not cropped out of it.
  const clip = await page.evaluate(() => {
    const rects = [".search", ".actions"]
      .map((selector) =>
        document.querySelector(selector)?.getBoundingClientRect()
      )
      .filter(Boolean);
    const left = Math.min(...rects.map((rect) => rect.left));
    const top = Math.min(...rects.map((rect) => rect.top));
    const right = Math.max(...rects.map((rect) => rect.right));
    const bottom = Math.max(...rects.map((rect) => rect.bottom));
    const pad = 8;
    const x = Math.max(0, left - pad);
    const y = Math.max(0, top - pad);
    return {
      x,
      y,
      width: Math.min(window.innerWidth - x, right - left + pad * 2),
      height: Math.min(window.innerHeight - y, bottom - top + pad * 2),
    };
  });
  writeFileSync(path, await page.screenshot({ type: "png", clip }));
  console.log(`wrote ${path}`);
}

async function settle(page) {
  await page.waitForFunction(() => window.__APP_READY__ === true, null, {
    timeout: 60_000,
  });
  await page.waitForSelector("#loader.is-hidden", { timeout: 60_000 });
  await page.waitForTimeout(2000);
}

const browser = await chromium.launch({ args: GL });
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
});

await page.goto(URL, { waitUntil: "domcontentloaded" });
await settle(page);

const input = page.locator(".search__input");
const emptyName =
  process.env.COMMAND_BAR_PHASE === "after"
    ? "after-empty-desktop.png"
    : "before-empty-desktop.png";
const typingName =
  process.env.COMMAND_BAR_PHASE === "after"
    ? "after-typing-desktop.png"
    : "before-typing-desktop.png";

await input.click();
await page.waitForTimeout(400);
await snap(page, emptyName);

await input.fill("night");
await page.waitForTimeout(200);
await snap(page, typingName);

if (process.env.COMMAND_BAR_PHASE === "after") {
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
  });
  await phone.goto(URL, { waitUntil: "domcontentloaded" });
  await settle(phone);
  const phoneInput = phone.locator(".search__input");
  await phoneInput.click();
  await phone.waitForTimeout(400);
  await snap(phone, "after-empty-phone.png");
  await phoneInput.fill("night");
  await phone.waitForTimeout(200);
  await snap(phone, "after-typing-phone.png");
  await phone.close();
}

await browser.close();
