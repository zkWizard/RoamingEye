// Regenerate docs/cyclones-preview/after-*.png
// Usage: npm run dev, then: node scripts/capture-cyclones-preview.mjs
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const BASE = process.env.CYCLONES_URL ?? "http://127.0.0.1:5173/";
const OUT_DIR = "docs/cyclones-preview";
const GL = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
];

function viewUrl(look) {
  const url = new URL(BASE);
  url.searchParams.set("cyclonesPreview", "1");
  const hash = new URLSearchParams({
    lat: "27.2",
    lon: "-82.4",
    alt: "0.72",
  });
  if (look) hash.set("look", look);
  url.hash = hash.toString();
  return url.toString();
}

async function settle(page) {
  await page.waitForFunction(() => window.__APP_READY__ === true, null, {
    timeout: 60_000,
  });
  await page.waitForFunction(
    () =>
      document.querySelector("#loader")?.classList.contains("is-hidden") ===
      true,
    null,
    { timeout: 60_000 }
  );
}

async function showIrma(page) {
  await page.locator(".toolbar__fold--live summary").click();
  const toggle = page.locator('.toolbar__item[data-overlay="cyclones"]');
  await toggle.scrollIntoViewIfNeeded();
  await toggle.click();
  await page.waitForSelector(".cyclone-marker__name", { timeout: 20_000 });
  await page.waitForFunction(
    () =>
      document.querySelector(".cyclone-marker__name")?.textContent === "Irma",
    null,
    { timeout: 20_000 }
  );
  // Let the forecast mesh and a few imagery tiles land.
  await page.waitForTimeout(3500);
}

async function snap(page, name) {
  const path = join(OUT_DIR, name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, await page.screenshot({ type: "png" }));
  console.log(`wrote ${path}`);
}

const browser = await chromium.launch({ args: GL });
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
});

await page.goto(viewUrl(), { waitUntil: "domcontentloaded" });
await settle(page);
await showIrma(page);
await snap(page, "after-irma-fixture.png");

await page.locator(".toolbar__fold--settings summary").click();
const night = page.locator(".look-row__button", { hasText: "Night vision" });
await night.waitFor({ timeout: 20_000 });
await night.click();
await page.locator(".toolbar__fold--settings summary").click();
await page.waitForFunction(
  () => document.documentElement.dataset.look === "night",
  null,
  { timeout: 20_000 }
);
await page.waitForTimeout(1200);
await snap(page, "after-irma-night.png");

await browser.close();
