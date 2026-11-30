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
  writeFileSync(
    path,
    await page.locator(".search").screenshot({ type: "png" })
  );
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

await browser.close();
