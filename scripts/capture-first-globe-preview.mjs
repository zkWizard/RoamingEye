/**
 * First-globe shots for docs/first-globe-time-preview.
 *
 * Desktop 1440x900 and phone 390x844, after the loading curtain has hidden.
 * The welcome card is already dismissed, so the shot is the globe the timer
 * waits on. JPEG, so the folder stays small.
 *
 * FIRST_GLOBE_URL   default http://127.0.0.1:4173/
 * OUT_DIR           default docs/first-globe-time-preview
 * PREFIX            before or after
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const URL = process.env.FIRST_GLOBE_URL ?? "http://127.0.0.1:4173/";
const OUT = process.env.OUT_DIR ?? "docs/first-globe-time-preview";
const PREFIX = process.env.PREFIX ?? "before";

const VIEWPORTS = [
  { id: "1440x900", width: 1440, height: 900 },
  { id: "390x844", width: 390, height: 844 },
];

mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

for (const size of VIEWPORTS) {
  const page = await browser.newPage({
    viewport: { width: size.width, height: size.height },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
    window.localStorage.setItem("roamingeye:theme", "dark");
  });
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
  await page.waitForTimeout(700);
  const path = join(OUT, `${PREFIX}-${size.id}.jpg`);
  await page.screenshot({ path, type: "jpeg", quality: 60 });
  console.log("wrote", path);
  await page.close();
}

await browser.close();
