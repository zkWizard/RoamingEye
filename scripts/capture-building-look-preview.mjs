// Regenerate docs/building-look-preview/* after OSM building alignment or shading.
// Usage: npm run dev, then: node scripts/capture-building-look-preview.mjs
// Optional: PREFIX=before node scripts/capture-building-look-preview.mjs
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const URL = process.env.TERRAIN_URL ?? "http://127.0.0.1:5173/";
const OUT_DIR = "docs/building-look-preview";
const PREFIX = process.env.PREFIX ?? "after";
const GL = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
];

const LAYER = "layer=terrain";

// The share hash stores the unit-globe angle, not WGS84 geodetic latitude.
// These angles are the globe latitudes of Midtown and Lower Manhattan, so the
// tilted view actually looks at those streets. alt sits near the closest the
// camera may come, a few hundred metres up.
const VIEWS = [
  {
    id: "midtown",
    hash: `${LAYER}&lat=40.56868&lon=-73.9851&alt=-0.005378&pitch=62&hdg=24`,
  },
  {
    id: "lower-manhattan",
    hash: `${LAYER}&lat=40.51723&lon=-74.0130&alt=-0.005378&pitch=60&hdg=-16`,
  },
];

function isHost(url, host) {
  try {
    return new URL(url).hostname === host;
  } catch {
    return false;
  }
}

async function snap(page, name) {
  const path = join(OUT_DIR, name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, await page.screenshot({ type: "png" }));
  console.log(`wrote ${path}`);
}

async function arm(page) {
  await page.addInitScript(() => {
    globalThis.localStorage?.setItem("roamingeye:stories-welcome", "done");
    globalThis.localStorage?.setItem(
      "roamingeye:real-light",
      JSON.stringify({ real: true, science: false })
    );
  });
}

async function waitView(page) {
  await page.waitForFunction(() => window.__APP_READY__ === true, null, {
    timeout: 60_000,
  });
  await page.waitForSelector("#loader.is-hidden", { timeout: 60_000 });
  await page
    .waitForResponse(
      (res) =>
        isHost(res.url(), "tiles.openfreemap.org") &&
        res.request().method() === "GET",
      { timeout: 40_000 }
    )
    .catch(() => undefined);
  await page
    .waitForResponse(
      (res) => isHost(res.url(), "server.arcgisonline.com") && res.ok(),
      { timeout: 40_000 }
    )
    .catch(() => undefined);
  await page.waitForTimeout(14_000);
}

const only = process.env.ONLY;
const browser = await chromium.launch({ args: GL });

for (const view of VIEWS) {
  if (only && view.id !== only) continue;
  const desktop = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });
  await arm(desktop);
  await desktop.goto(`${URL.replace(/\/$/, "")}/#${view.hash}`);
  await waitView(desktop);
  await snap(desktop, `${PREFIX}-desktop-${view.id}.png`);
  await desktop.close();
}

if (!only || only === "midtown") {
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  await arm(phone);
  await phone.goto(`${URL.replace(/\/$/, "")}/#${VIEWS[0].hash}`);
  await waitView(phone);
  const fold = phone.locator("#hud-collapse");
  if (await fold.isVisible()) {
    const expanded = await fold.getAttribute("aria-expanded");
    if (expanded === "true") await fold.click();
  }
  await phone.waitForTimeout(800);
  await snap(phone, `${PREFIX}-phone-midtown.png`);
  await phone.close();
}

await browser.close();
