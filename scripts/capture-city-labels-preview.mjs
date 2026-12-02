// Regenerate docs/city-labels-preview after city-zoom cartography labels.
// Usage: npm run dev, then: node scripts/capture-city-labels-preview.mjs
// Optional: PREFIX=before node scripts/capture-city-labels-preview.mjs
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const URL = process.env.CITY_LABELS_URL ?? "http://127.0.0.1:5173/";
const OUT_DIR = "docs/city-labels-preview";
const PREFIX = process.env.PREFIX ?? "after";
const GL = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
];

// Close enough that the shaded-relief drape has stepped aside (satellite
// photo and 3D buildings) while neighbourhood and water names are still on.
const VIEWS = [
  {
    id: "manhattan",
    hash: "layer=terrain&lat=40.5678&lon=-73.9855&alt=-0.00522&pitch=58&hdg=28",
    // Mid-November solar noon over New York, so the towers stay in daylight
    // the way the before shots were taken. The live clock is before dawn there.
    clock: "2026-11-15T17:00:00.000Z",
  },
  {
    id: "san-francisco-bay",
    hash: "layer=terrain&lat=37.60&lon=-122.36&alt=-0.00498&pitch=54&hdg=-115",
  },
  {
    id: "london",
    // Hash latitude is the unit-globe angle. Central London sits lower than
    // its map latitude, and the camera has to drop further at this latitude
    // before the shaded relief steps aside.
    hash: "layer=terrain&lat=51.3194&lon=-0.12&alt=-0.00582&pitch=56&hdg=20",
  },
];

function isOpenFreeMapTile(url) {
  try {
    return new URL(url).hostname === "tiles.openfreemap.org";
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

async function arm(page, clock) {
  await page.addInitScript((iso) => {
    globalThis.localStorage?.setItem("roamingeye:stories-welcome", "done");
    if (!iso) return;
    const fixed = new Date(iso).getTime();
    const Orig = Date;
    function PinnedDate(...args) {
      if (args.length === 0) return new Orig(fixed);
      return new Orig(...args);
    }
    PinnedDate.prototype = Orig.prototype;
    PinnedDate.now = () => fixed;
    PinnedDate.UTC = Orig.UTC;
    PinnedDate.parse = Orig.parse;
    globalThis.Date = PinnedDate;
  }, clock ?? null);
}

async function settle(page, tileWait) {
  await page.waitForFunction(() => window.__APP_READY__ === true, null, {
    timeout: 60_000,
  });
  await page.waitForSelector("#loader.is-hidden", { timeout: 60_000 });
  await page.waitForFunction(() => (window.__VIEW_PITCH__ ?? 0) > 40, null, {
    timeout: 20_000,
  });
  await page.evaluate(() => {
    const btn = document.querySelector('.toolbar__item[title="Cities"]');
    if (btn && btn.getAttribute("aria-pressed") !== "true") btn.click();
  });
  await tileWait;
  await page.waitForTimeout(8_000);
  const imagery = page.locator("#timeline-status");
  for (let attempt = 0; attempt < 3; attempt++) {
    const text = ((await imagery.textContent().catch(() => "")) ?? "").trim();
    if (!/failed to load|Loading imagery/i.test(text)) break;
    const retry = page.locator(".status-retry");
    if (await retry.isVisible().catch(() => false)) await retry.click();
    await page.waitForTimeout(6_000);
  }
  const nearClose = page.locator(".near-here__close");
  if (await nearClose.isVisible().catch(() => false)) await nearClose.click();
  await page.mouse.move(8, 8);
  await page.evaluate(() => {
    document.querySelector("#hover-tooltip")?.classList.remove("is-visible");
  });
}

function watchTiles(page) {
  return page
    .waitForResponse(
      (res) => isOpenFreeMapTile(res.url()) && res.request().method() === "GET",
      { timeout: 30_000 }
    )
    .catch(() => undefined);
}

async function foldPhone(page) {
  const fold = page.locator("#hud-collapse");
  if (await fold.isVisible()) {
    const expanded = await fold.getAttribute("aria-expanded");
    if (expanded === "true") await fold.click();
  }
  const sheet = page.locator(".toolbar.is-collapsed");
  if ((await sheet.count()) === 0) {
    const handle = page.locator(".toolbar__handle");
    if (await handle.isVisible()) {
      const expanded = await handle.getAttribute("aria-expanded");
      if (expanded === "true") await handle.click();
    }
  }
}

const only = process.env.ONLY;
const views = only ? VIEWS.filter((view) => view.id === only) : VIEWS;

const browser = await chromium.launch({ args: GL });

for (const view of views) {
  const desktop = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });
  await arm(desktop, view.clock);
  const desktopTiles = watchTiles(desktop);
  await desktop.goto(`${URL.replace(/\/$/, "")}/#${view.hash}`);
  await settle(desktop, desktopTiles);
  await snap(desktop, `${PREFIX}-desktop-${view.id}.png`);
  await desktop.close();

  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  await arm(phone, view.clock);
  const phoneTiles = watchTiles(phone);
  await phone.goto(`${URL.replace(/\/$/, "")}/#${view.hash}`);
  await settle(phone, phoneTiles);
  await foldPhone(phone);
  await phone.waitForTimeout(800);
  await snap(phone, `${PREFIX}-phone-${view.id}.png`);
  await phone.close();
}

await browser.close();
