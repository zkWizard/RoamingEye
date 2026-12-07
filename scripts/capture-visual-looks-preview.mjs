// Regenerate docs/visual-looks-preview/*.
// Usage: npm run dev, then: node scripts/capture-visual-looks-preview.mjs
// PREFIX=before captures the looks already on main (look=cinematic).
// PREFIX=after captures the finish as cine=1 and the Look panel.
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const URL = process.env.LOOKS_URL ?? "http://127.0.0.1:5173/";
const OUT_DIR = process.env.OUT_DIR ?? "docs/visual-looks-preview";
const PREFIX = process.env.PREFIX ?? "after";
const GL = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
];

// A fixed month over Africa, far enough that the limb (and the sun's glow)
// stays in frame. The same hash is the before and the after.
const BASE = "layer=ndvi&t=2026-10&lat=2.00&lon=18.00&alt=2.20";

const LOOKS = (
  process.env.LOOKS ?? "natural,night,thermal,noir,crt,blueprint,cinematic"
)
  .split(",")
  .map((id) => id.trim())
  .filter(Boolean);

const VIEWPORTS = [
  { id: "desktop", width: 1440, height: 900 },
  { id: "phone", width: 390, height: 844 },
];

function hashFor(look) {
  if (look === "natural") return `#${BASE}`;
  if (look === "cinematic" && PREFIX === "after") return `#${BASE}&cine=1`;
  return `#${BASE}&look=${look}`;
}

function snap(page, name) {
  const path = join(OUT_DIR, name);
  mkdirSync(dirname(path), { recursive: true });
  return page.screenshot({ type: "png" }).then((buf) => {
    writeFileSync(path, buf);
    console.log(`wrote ${path}`);
  });
}

async function boot(page, hash, shot) {
  // A query string forces a full reload. A hash-only goto keeps the running
  // app, which reads the look once at boot and would photograph Natural.
  const reload = `?shot=${encodeURIComponent(shot)}`;
  await page.goto(`${URL}${reload}${hash}`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(
    () => {
      const loader = document.querySelector("#loader");
      return (
        window.__APP_READY__ === true &&
        !!loader &&
        window.getComputedStyle(loader).visibility === "hidden"
      );
    },
    null,
    { timeout: 45_000 }
  );
  // Wait for a real GIBS tile. The host is checked by name so a query
  // string cannot pretend to be the imagery server.
  await page
    .waitForResponse(
      (res) => {
        try {
          const host = new URL(res.url()).hostname;
          return (
            host === "gibs.earthdata.nasa.gov" &&
            res.ok() &&
            res.request().resourceType() === "image"
          );
        } catch {
          return false;
        }
      },
      { timeout: 20_000 }
    )
    .catch(() => undefined);
  await page.waitForTimeout(1800);
}

async function openSettingsLooks(page, phone) {
  if (phone) {
    await page.locator("#more-button").click();
    await page.locator("#map-overlays-link").click();
    await page.waitForTimeout(250);
  }
  const summary = page.locator(".toolbar__fold--settings summary");
  if ((await summary.getAttribute("aria-expanded")) !== "true") {
    const open = await page
      .locator(".toolbar__fold--settings")
      .evaluate((el) => el.open);
    if (!open) await summary.click();
  }
  await page.locator(".look-row, .look-panel").first().waitFor({
    state: "visible",
    timeout: 15_000,
  });
  await page.locator(".look-row, .look-panel").first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
}

async function openLookControl(page, phone) {
  if (PREFIX === "after") {
    await page.locator("#more-button").click();
    await page.locator("#look-link").click();
    await page.locator(".look-picker").waitFor({ state: "visible" });
    await page.waitForTimeout(200);
    return;
  }
  await openSettingsLooks(page, phone);
}

async function main() {
  const browser = await chromium.launch({ args: GL });
  const only = process.env.ONLY;
  try {
    for (const viewport of VIEWPORTS) {
      if (
        only &&
        only !== viewport.id &&
        only !== "menu" &&
        only !== "picker"
      ) {
        continue;
      }
      const page = await browser.newPage({
        viewport: { width: viewport.width, height: viewport.height },
        deviceScaleFactor: 1,
      });
      await page.addInitScript(() => {
        window.localStorage.setItem("roamingeye:stories-welcome", "done");
      });
      const phone = viewport.id === "phone";
      if (!only || only === viewport.id) {
        for (const look of LOOKS) {
          if (process.env.LOOK && process.env.LOOK !== look) continue;
          await boot(page, hashFor(look), `${PREFIX}-${look}-${viewport.id}`);
          await page.waitForTimeout(600);
          await snap(page, `${PREFIX}-${look}-${viewport.id}.png`);
        }
      }
      if (
        !process.env.SKIP_UI &&
        !process.env.LOOK &&
        (!only || only === "picker")
      ) {
        await boot(page, hashFor("natural"), `${PREFIX}-picker-${viewport.id}`);
        await openLookControl(page, phone);
        await snap(page, `${PREFIX}-picker-${viewport.id}.png`);
        if (PREFIX === "after") {
          await page.keyboard.press("Escape");
          await openSettingsLooks(page, phone);
          await snap(page, `${PREFIX}-settings-${viewport.id}.png`);
        }
      }
      if (
        !process.env.SKIP_UI &&
        !process.env.LOOK &&
        (!only || only === "menu")
      ) {
        await boot(page, hashFor("natural"), `${PREFIX}-menu-${viewport.id}`);
        await page.locator("#more-button").click();
        await page.locator("#more-menu").waitFor({ state: "visible" });
        await page.waitForTimeout(150);
        await snap(page, `${PREFIX}-menu-${viewport.id}.png`);
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
