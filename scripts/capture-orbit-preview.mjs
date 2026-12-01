// Two frames of an Orbit here turn, for docs/orbit-preview.
// Usage: npm run dev (or preview), then node scripts/capture-orbit-preview.mjs
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const URL = process.env.ORBIT_URL ?? "http://localhost:5173/";
const OUT_DIR = "docs/orbit-preview";
const HASH = "lat=28.6&lon=86.9&alt=0.32&pitch=55&hdg=25&light=flat";
const GL = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
];

function turn(from, to) {
  let delta = to - from;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  return Math.abs(delta);
}

const browser = await chromium.launch({ args: GL });
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
});
mkdirSync(OUT_DIR, { recursive: true });
await page.goto(`${URL}#${HASH}`);
await page.waitForFunction(() => window.__APP_READY__ === true, null, {
  timeout: 60_000,
});
await page.waitForSelector("#loader.is-hidden", { timeout: 60_000 });
await page.waitForSelector(".tilt-dock__orbit", { timeout: 30_000 });
// Let the Himalaya tiles settle so the two frames show the same ground.
await page.waitForTimeout(12_000);

const orbit = page.locator(".tilt-dock__orbit");
const heading = () => page.evaluate(() => window.__VIEW_HDG__ ?? 0);
const start = await heading();
await orbit.click();
await page.waitForFunction(
  (from) => {
    const now = window.__VIEW_HDG__ ?? 0;
    let delta = now - from;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    return Math.abs(delta) > 6;
  },
  start,
  { timeout: 20_000 }
);
await page.screenshot({ path: join(OUT_DIR, "before-orbit.png") });
const mid = await heading();
await page.waitForFunction(
  (from) => {
    const now = window.__VIEW_HDG__ ?? 0;
    let delta = now - from;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    return Math.abs(delta) > 40;
  },
  mid,
  { timeout: 20_000 }
);
await page.screenshot({ path: join(OUT_DIR, "after-orbit.png") });
console.log(
  `wrote ${OUT_DIR}/before-orbit.png and after-orbit.png (turn ${turn(start, await heading()).toFixed(0)} deg)`
);
await browser.close();
