import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const URL = process.env.RAIL_URL ?? "http://127.0.0.1:5173/";
const OUT = process.env.OUT_DIR ?? "docs/laptop-rail-preview";
const PREFIX = process.env.PREFIX ?? "before";

const VIEWPORTS = [
  { id: "1440x900", width: 1440, height: 900 },
  { id: "1280x720", width: 1280, height: 720 },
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
  });
  await page.goto(`${URL}?shot=${PREFIX}-${size.id}`, {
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
    { timeout: 45000 }
  );
  await page.locator(".view-card").first().waitFor({ state: "attached" });
  await page
    .locator("#intro")
    .waitFor({ state: "visible", timeout: 8000 })
    .catch(() => {});
  await page.waitForTimeout(1200);
  const path = join(OUT, `${PREFIX}-${size.id}.jpg`);
  await page.screenshot({ path, type: "jpeg", quality: 62 });
  console.log("wrote", path);
  await page.close();
}

await browser.close();
