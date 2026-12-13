/**
 * Orbital globe shots for docs/globe-atmosphere-preview.
 *
 * Home (Greenery) and Today's Earth, dark and light, desktop 1440x900 and
 * phone 390x844. JPEG, so the folder stays small.
 *
 * GLOBE_URL   default http://127.0.0.1:5173/
 * OUT_DIR     default docs/globe-atmosphere-preview
 * PREFIX      before or after
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const URL = process.env.GLOBE_URL ?? "http://127.0.0.1:5173/";
const OUT = process.env.OUT_DIR ?? "docs/globe-atmosphere-preview";
const PREFIX = process.env.PREFIX ?? "before";

const VIEWPORTS = [
  { id: "desktop", width: 1440, height: 900 },
  { id: "phone", width: 390, height: 844 },
];
const THEMES = ["dark", "light"];

mkdirSync(OUT, { recursive: true });

async function launch() {
  return chromium.launch({
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  });
}

async function boot(page, theme) {
  await page.addInitScript((saved) => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
    window.localStorage.setItem("roamingeye:theme", saved);
  }, theme);
  await page.goto(URL, { waitUntil: "domcontentloaded" });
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
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
  await page
    .waitForFunction(
      () =>
        window.performance
          .getEntriesByType("resource")
          .some((entry) => entry.name.includes("skyBoot")),
      null,
      { timeout: 20_000 }
    )
    .catch(() => {});
  await page.waitForTimeout(2200);
}

async function openToday(page) {
  const compact = await page.evaluate(() =>
    document.getElementById("app")?.classList.contains("mobile-compact-ui")
  );
  if (compact) {
    await page.locator("#more-button").click();
    await page.locator("#map-overlays-link").click();
  }
  const fold = page.locator(".toolbar__fold--live summary");
  if (await fold.isVisible().catch(() => false)) await fold.click();
  await page.locator('.toolbar__item[data-overlay="today-earth"]').click();
  await page.waitForFunction(
    () => {
      const label = document.getElementById("today-earth-label");
      return label && !label.hidden && (label.textContent ?? "").length > 0;
    },
    null,
    { timeout: 40_000 }
  );
  await page.waitForTimeout(2200);
  await page.evaluate(() => {
    const live = document.querySelector(".toolbar__fold--live");
    if (live) live.open = false;
    const menu = document.querySelector(".actions__menu");
    if (menu) menu.hidden = true;
    const toolbar = document.querySelector("#toolbar");
    if (
      toolbar &&
      document.getElementById("app")?.classList.contains("mobile-compact-ui")
    ) {
      toolbar.classList.add("is-collapsed");
    }
  });
  await page.waitForTimeout(400);
}

for (const theme of THEMES) {
  for (const size of VIEWPORTS) {
    // A fresh browser each shot. One SwiftShader frame can wedge the next.
    const browser = await launch();
    const page = await browser.newPage({
      viewport: { width: size.width, height: size.height },
      deviceScaleFactor: 1,
      colorScheme: theme,
    });
    await boot(page, theme);
    const home = join(OUT, `${PREFIX}-${size.id}-${theme}-home.jpg`);
    await page.screenshot({ path: home, type: "jpeg", quality: 62 });
    console.log("wrote", home);
    await openToday(page);
    const today = join(OUT, `${PREFIX}-${size.id}-${theme}-today.jpg`);
    await page.screenshot({ path: today, type: "jpeg", quality: 62 });
    console.log("wrote", today);
    await browser.close();
  }
}
