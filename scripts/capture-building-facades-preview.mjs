// Regenerate docs/building-facades-preview/* for the procedural window grids.
// Usage: npm run dev, then: node scripts/capture-building-facades-preview.mjs
// Optional: PREFIX=before node scripts/capture-building-facades-preview.mjs
// Optional: ONLY=day or ONLY=night
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const URL = process.env.TERRAIN_URL ?? "http://127.0.0.1:5173/";
const OUT_DIR = "docs/building-facades-preview";
const PREFIX = process.env.PREFIX ?? "after";
const GL = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
];

const LAYER = "layer=terrain";

// The share hash stores the unit-globe angle, not WGS84 geodetic latitude.
// This angle is the globe latitude of Midtown, pitched so the walls face the
// camera, at the closest the camera may come (a few hundred metres up).
const MIDTOWN = `${LAYER}&lat=40.56868&lon=-73.9851&alt=-0.005378&pitch=62&hdg=24`;

// Afternoon in June: the sun is high enough to light a wall, low enough that
// the shaded face still reads. December evening: the sun is below the horizon
// in New York, which is when the window lights turn on.
const MOMENTS = [
  { id: "day", time: "2026-06-15T19:00:00Z" },
  { id: "night", time: "2026-12-15T03:30:00Z" },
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
  // The compositor shot. page.screenshot waits out a live WebGL frame and
  // times out once the globe is drawing every frame.
  const client = await page.context().newCDPSession(page);
  const shot = await client.send("Page.captureScreenshot", { format: "png" });
  await client.detach();
  writeFileSync(path, Buffer.from(shot.data, "base64"));
  console.log(`wrote ${path}`);
}

async function arm(page, time) {
  await page.clock.install({ time: new Date(time) });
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
  await page.waitForFunction(
    () =>
      document.querySelector("#loader")?.classList.contains("is-hidden") ===
      true,
    null,
    { timeout: 60_000 }
  );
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

for (const moment of MOMENTS) {
  if (only && moment.id !== only) continue;
  const desktop = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });
  await arm(desktop, moment.time);
  await desktop.goto(`${URL.replace(/\/$/, "")}/#${MIDTOWN}`);
  await waitView(desktop);
  await snap(desktop, `${PREFIX}-desktop-midtown-${moment.id}.png`);
  await desktop.close();

  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  await arm(phone, moment.time);
  await phone.goto(`${URL.replace(/\/$/, "")}/#${MIDTOWN}`);
  await waitView(phone);
  const fold = phone.locator("#hud-collapse");
  if (await fold.isVisible()) {
    const expanded = await fold.getAttribute("aria-expanded");
    if (expanded === "true") await fold.click();
  }
  await phone.waitForTimeout(800);
  await snap(phone, `${PREFIX}-phone-midtown-${moment.id}.png`);
  await phone.close();
}

await browser.close();
