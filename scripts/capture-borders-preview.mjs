// Before and after shots for the Borders overlay.
// FRAME_PHASE=before|after  FRAME_PORT=5173
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "after" ? "after" : "before";
const port = process.env.FRAME_PORT ?? "5173";
const outDir = "docs/borders-preview";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

const VIEWS = [
  {
    name: "wide",
    // Atlantic between the Americas and Africa: bright land and dark ocean.
    hash: "#lat=8&lon=-28&alt=2.7",
    satellite: false,
  },
  {
    name: "region",
    // Eastern Mediterranean: bright desert, dark sea, several country lines.
    hash: "#lat=30&lon=24&alt=1.1",
    satellite: true,
  },
];

const THEMES = ["dark", "light"];

const FRAMES = [
  { name: "desktop-1440x900", width: 1440, height: 900, phone: false },
  { name: "phone-390x844", width: 390, height: 844, phone: true },
];

async function boot(page, { hash, satellite, theme }) {
  await page.addInitScript(
    ({ satellite: photo, theme: mode }) => {
      window.localStorage.setItem("roamingeye:stories-welcome", "done");
      window.localStorage.setItem("roamingeye:theme", mode);
      const overlays = ["hd", "atmosphere", "borders"];
      if (photo) overlays.push("today-earth");
      window.localStorage.setItem(
        "roamingeye:session",
        JSON.stringify({
          layer: "ndvi",
          overlays,
          atlasBorders: "on",
        })
      );
    },
    { satellite, theme }
  );
  await page.goto(`http://127.0.0.1:${port}/${hash}`, {
    waitUntil: "domcontentloaded",
    timeout: 90_000,
  });
  await page.waitForFunction(
    () => {
      const loader = document.querySelector("#loader");
      return (
        window.__APP_READY__ === true &&
        !!loader &&
        loader.classList.contains("is-hidden")
      );
    },
    null,
    { timeout: 90_000 }
  );
  await page.waitForFunction(
    () => {
      const button = document.querySelector('[data-overlay="borders"]');
      return button?.getAttribute("aria-pressed") === "true";
    },
    null,
    { timeout: 20_000 }
  );
  await page.evaluate(() => document.fonts.ready);
  if (satellite) {
    await page
      .waitForResponse(
        (res) =>
          res.ok() &&
          res.url().includes("VIIRS") &&
          res.url().includes("TrueColor"),
        { timeout: 40_000 }
      )
      .catch(() => undefined);
  }
  // Lines and the photo both arrive after the curtain.
  await page.waitForTimeout(satellite ? 7000 : 5000);
}

async function openBordersInfo(page, phone) {
  if (phone) {
    await page.locator("#more-button").click();
    await page.locator("#map-overlays-link").click();
    await page
      .locator('[data-overlay="borders"]')
      .waitFor({ state: "visible", timeout: 8000 });
  }
  await page.locator('[data-overlay="borders"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
}

for (const frame of FRAMES) {
  for (const theme of THEMES) {
    for (const view of VIEWS) {
      const page = await browser.newPage({
        viewport: { width: frame.width, height: frame.height },
        deviceScaleFactor: frame.phone ? 2 : 1,
        colorScheme: theme,
        hasTouch: frame.phone,
        isMobile: frame.phone,
      });
      await boot(page, { hash: view.hash, satellite: view.satellite, theme });
      const file = `${outDir}/${phase}-${view.name}-${theme}-${frame.name}.jpg`;
      await page.screenshot({
        path: file,
        type: "jpeg",
        quality: 72,
        timeout: 120_000,
      });
      console.log("wrote", file);
      await page.close();
    }

    const info = await browser.newPage({
      viewport: { width: frame.width, height: frame.height },
      deviceScaleFactor: frame.phone ? 2 : 1,
      colorScheme: theme,
      hasTouch: frame.phone,
      isMobile: frame.phone,
    });
    await boot(info, {
      hash: VIEWS[0].hash,
      satellite: false,
      theme,
    });
    await openBordersInfo(info, frame.phone);
    const infoFile = `${outDir}/${phase}-info-${theme}-${frame.name}.jpg`;
    await info.screenshot({
      path: infoFile,
      type: "jpeg",
      quality: 72,
      timeout: 120_000,
    });
    console.log("wrote", infoFile);
    await info.close();
  }
}

await browser.close();
