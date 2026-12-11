// Before and after shots of Settings, both themes, and the sunlight and
// picture-style modes. Desktop is 1440x900. Phone is 390x844.
// FRAME_PHASE=before|after  FRAME_PORT=5173
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "after" ? "after" : "before";
const port = process.env.FRAME_PORT ?? "5173";
const outDir = "docs/settings-preview";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

const HASH = "#lat=18&lon=-90&alt=2.25&layer=ndvi&t=2026-10";

async function boot(page, theme) {
  await page.addInitScript((choice) => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
    window.localStorage.setItem("roamingeye:theme", choice);
  }, theme);
  await page.goto(`http://127.0.0.1:${port}/?shot=${phase}-${theme}${HASH}`, {
    waitUntil: "domcontentloaded",
  });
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
      { timeout: 25_000 }
    )
    .catch(() => undefined);
  await page
    .locator('.toolbar__item[data-overlay="real-light"]')
    .waitFor({ state: "attached", timeout: 20_000 })
    .catch(() => undefined);
  await page.waitForTimeout(1200);
}

async function blur(page) {
  await page.evaluate(() => {
    const active = document.activeElement;
    if (active && typeof active.blur === "function") active.blur();
  });
}

async function openSettings(page, phone) {
  if (phone) {
    const menu = page.locator("#more-button");
    if (await menu.isVisible()) {
      await menu.click();
      await page.locator("#map-overlays-link").click();
    } else {
      await page.locator(".toolbar__handle").click();
    }
    await page.waitForTimeout(300);
  }
  const fold = page.locator(".toolbar__fold--settings");
  const open = await fold.evaluate((el) => el.open);
  if (!open) await fold.locator("summary").click();
  await page
    .locator(".look-row, .look-panel")
    .first()
    .waitFor({ state: "visible", timeout: 15_000 });
  await fold.locator("summary").scrollIntoViewIfNeeded();
  await blur(page);
  await page.waitForTimeout(250);
}

async function shot(page, name) {
  const path = `${outDir}/${phase}-${name}.png`;
  await page.screenshot({ path, type: "png" });
  console.log(`wrote ${path}`);
}

async function frame(width, height, phone, theme, name, prepare) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    colorScheme: theme,
    hasTouch: phone,
  });
  const page = await context.newPage();
  await boot(page, theme);
  if (prepare) await prepare(page);
  await openSettings(page, phone);
  await shot(page, name);
  await context.close();
}

async function globeOnly(width, height, phone, theme, name, prepare) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    colorScheme: theme,
    hasTouch: phone,
  });
  const page = await context.newPage();
  await boot(page, theme);
  if (prepare) await prepare(page);
  await blur(page);
  await page.waitForTimeout(400);
  await shot(page, name);
  await context.close();
}

const desktop = { width: 1440, height: 900, phone: false };
const mobile = { width: 390, height: 844, phone: true };

await frame(
  desktop.width,
  desktop.height,
  false,
  "dark",
  "desktop-1440x900-settings-dark"
);
await frame(
  desktop.width,
  desktop.height,
  false,
  "light",
  "desktop-1440x900-settings-light"
);
await frame(
  mobile.width,
  mobile.height,
  true,
  "dark",
  "phone-390x844-settings-dark"
);
await frame(
  mobile.width,
  mobile.height,
  true,
  "light",
  "phone-390x844-settings-light"
);

await globeOnly(
  desktop.width,
  desktop.height,
  false,
  "dark",
  "desktop-1440x900-sunlight-dark",
  async (page) => {
    const real = page.locator('.toolbar__item[data-overlay="real-light"]');
    if ((await real.getAttribute("aria-pressed")) !== "true")
      await real.click();
    const sky = page.locator('.toolbar__item[data-overlay="atmosphere"]');
    if ((await sky.getAttribute("aria-pressed")) !== "true") await sky.click();
  }
);
await globeOnly(
  desktop.width,
  desktop.height,
  false,
  "light",
  "desktop-1440x900-sunlight-light",
  async (page) => {
    const real = page.locator('.toolbar__item[data-overlay="real-light"]');
    if ((await real.getAttribute("aria-pressed")) !== "true")
      await real.click();
  }
);
await globeOnly(
  mobile.width,
  mobile.height,
  true,
  "dark",
  "phone-390x844-sunlight-dark"
);
await globeOnly(
  mobile.width,
  mobile.height,
  true,
  "light",
  "phone-390x844-sunlight-light"
);

await globeOnly(
  desktop.width,
  desktop.height,
  false,
  "dark",
  "desktop-1440x900-sun-on-maps",
  async (page) => {
    const fold = page.locator(".toolbar__fold--settings");
    if (!(await fold.evaluate((el) => el.open))) {
      await fold.locator("summary").click();
    }
    const maps = page.locator('.toolbar__item[data-overlay="science-light"]');
    await maps.click();
    await blur(page);
    await page.waitForTimeout(600);
  }
);
await globeOnly(
  mobile.width,
  mobile.height,
  true,
  "light",
  "phone-390x844-sun-on-maps",
  async (page) => {
    await page.locator("#more-button").click();
    await page.locator("#map-overlays-link").click();
    const fold = page.locator(".toolbar__fold--settings");
    if (!(await fold.evaluate((el) => el.open))) {
      await fold.locator("summary").click();
    }
    const maps = page.locator('.toolbar__item[data-overlay="science-light"]');
    if ((await maps.getAttribute("aria-pressed")) !== "true")
      await maps.click();
    await page.locator(".toolbar__handle").click();
    await blur(page);
    await page.waitForTimeout(600);
  }
);

await globeOnly(
  desktop.width,
  desktop.height,
  false,
  "dark",
  "desktop-1440x900-green-night",
  async (page) => {
    const fold = page.locator(".toolbar__fold--settings");
    if (!(await fold.evaluate((el) => el.open))) {
      await fold.locator("summary").click();
    }
    await page.locator('.look-row .look-choice[data-look="night"]').click();
    await page.keyboard.press("Escape");
    await blur(page);
  }
);
await globeOnly(
  mobile.width,
  mobile.height,
  true,
  "light",
  "phone-390x844-green-night",
  async (page) => {
    await page.locator("#more-button").click();
    await page.locator("#map-overlays-link").click();
    const fold = page.locator(".toolbar__fold--settings");
    if (!(await fold.evaluate((el) => el.open))) {
      await fold.locator("summary").click();
    }
    await page.locator('.look-row .look-choice[data-look="night"]').click();
    await page.locator(".toolbar__handle").click();
    await blur(page);
  }
);

await browser.close();
