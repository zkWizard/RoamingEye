// Before and after shots of the dock colour bar.
// Usage: npm run dev, then node scripts/capture-legend-plain-preview.mjs
// FRAME_PHASE=before writes before-*.jpg. The default is after.
// FRAME_PORT defaults to 5173.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const outDir = "docs/legend-plain-preview";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

const views = [
  { name: "desktop-1440x900", width: 1440, height: 900 },
  { name: "phone-390x844", width: 390, height: 844 },
];

const layers = [
  { id: "aerosol", slug: "smoke", hash: "#layer=aerosol&t=2020-06" },
  { id: "ndvi", slug: "greenery", hash: "#layer=ndvi&t=2024-06" },
  { id: "lst", slug: "temperature", hash: "#layer=lst&t=2024-06" },
  { id: "precip", slug: "rain", hash: "#layer=precip&t=2024-06" },
];

async function boot(page, hash) {
  await page.addInitScript(() => {
    try {
      window.localStorage.setItem("roamingeye:stories-welcome", "done");
      window.localStorage.setItem("roamingeye:theme", "dark");
    } catch {
      /* a fresh profile is already empty */
    }
  });
  // A hash-only change does not reload, so the previous layer would stay.
  await page.goto(
    `http://127.0.0.1:${port}/?shot=${encodeURIComponent(hash)}${hash}`,
    {
      waitUntil: "domcontentloaded",
    }
  );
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
    { timeout: 90000 }
  );
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
  await page
    .locator(".legend__bar")
    .waitFor({ state: "visible", timeout: 20000 });
  await page.waitForTimeout(600);
}

for (const view of views) {
  const page = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });
  for (const layer of layers) {
    await boot(page, layer.hash);
    const file = `${outDir}/${phase}-${layer.slug}-${view.name}.jpg`;
    await page.locator("#controls").screenshot({
      path: file,
      type: "jpeg",
      quality: 80,
    });
    console.log("wrote", file);
  }
  await page.close();
}

await browser.close();
