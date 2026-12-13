// City frames for Live Review 15. One headless browser per city. The place
// card is closed so its sampler does not starve the Esri tiles, and the
// screenshot waits until the dock says Esri.
//
//   ONLY=desk-paris node scripts/capture-live-review-15-city.mjs
import { execFileSync } from "node:child_process";
import { chromium } from "@playwright/test";

const LIVE = "https://roamingeye.org";
const outDir = "docs/live-review-15";

const shots = [
  {
    name: "desk-paris",
    width: 1440,
    height: 900,
    theme: "dark",
    hash: "#layer=ndvi&t=2026-11&lat=48.66733&lon=2.35300&alt=-0.005054&pitch=55.0&place=48.8581%2C2.3530%2C48.8481%2C48.8681%2C2.3430%2C2.3630%2C%2CParis&q=Paris",
  },
  {
    name: "desk-tokyo",
    width: 1440,
    height: 900,
    theme: "dark",
    hash: "#layer=ndvi&t=2026-11&lat=35.50485&lon=139.74950&alt=-0.004301&pitch=55.0&place=35.6870%2C139.7495%2C35.6770%2C35.6970%2C139.7395%2C139.7595%2C%2CTokyo&q=Tokyo",
  },
  {
    name: "desk-newyork",
    width: 1440,
    height: 900,
    theme: "dark",
    hash: "#layer=ndvi&t=2026-11&lat=40.53141&lon=-73.99570&alt=-0.004583&pitch=55.0&place=40.7216%2C-73.9957%2C40.7116%2C40.7316%2C-74.0057%2C-73.9857%2C%2CNew+York&q=New+York",
  },
  {
    name: "phone-paris",
    width: 390,
    height: 844,
    theme: "dark",
    hash: "#layer=ndvi&t=2026-11&lat=48.66733&lon=2.35300&alt=-0.005054&pitch=55.0&place=48.8581%2C2.3530%2C48.8481%2C48.8681%2C2.3430%2C2.3630%2C%2CParis&q=Paris",
  },
  {
    name: "phone-paris-light",
    width: 390,
    height: 844,
    theme: "light",
    hash: "#layer=ndvi&t=2026-11&lat=48.66733&lon=2.35300&alt=-0.005054&pitch=55.0&place=48.8581%2C2.3530%2C48.8481%2C48.8681%2C2.3430%2C2.3630%2C%2CParis&q=Paris",
    openDock: true,
  },
];

const only = process.env.ONLY ?? "";

async function one(shot) {
  if (process.env.CITY_W && process.env.CITY_H) {
    shot = {
      ...shot,
      width: Number(process.env.CITY_W),
      height: Number(process.env.CITY_H),
    };
  }
  console.log("BEGIN", shot.name, shot.width, shot.height);
  const browser = await chromium.launch({
    headless: true,
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--disable-features=CDPScreenshotNewSurface",
    ],
  });
  const context = await browser.newContext({
    viewport: { width: shot.width, height: shot.height },
    deviceScaleFactor: 1,
    colorScheme: shot.theme,
    hasTouch: shot.width < 500,
    isMobile: shot.width < 500,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  await page.addInitScript(
    ({ mode, wide }) => {
      try {
        window.localStorage.setItem("roamingeye:stories-welcome", "done");
        window.localStorage.setItem("roamingeye:time-hint", "done");
        window.localStorage.setItem("roamingeye:theme", mode);
      } catch {
        /* a blocked store still gets the attribute below */
      }
      const style = document.createElement("style");
      style.textContent =
        ".place-insights,.near-here,#hover-tooltip{display:none !important}";
      document.documentElement?.appendChild(style);
      // A 1440-wide city keeps the software renderer busy, and the
      // screenshot call never returns until that loop stops. A phone
      // frame returns on its own, and stopping it mid-shot hangs.
      if (!wide) return;
      const arm = window.setInterval(() => {
        if (window.performance.now() < 14000) return;
        if (!window.location.hash.includes("pitch=")) return;
        window.clearInterval(arm);
        window.requestAnimationFrame = () => 0;
        window.console.error("HELD");
      }, 400);
    },
    { mode: shot.theme, wide: shot.width >= 700 }
  );
  let held = false;
  page.on("console", (msg) => {
    if (msg.text().includes("HELD")) held = true;
  });
  try {
    // The place card's sampler keeps the main thread and the tile queue
    // busy, and a full 1440x900 screenshot of that scene does not return.
    // The camera hash is enough. Quadrant shots are small enough to return.
    const hash =
      shot.width < 500 && process.env.STRIP !== "1"
        ? shot.hash
        : shot.hash.replace(/&place=[^&]*/, "");
    await page.goto(new URL(hash, `${LIVE}/`).href, {
      waitUntil: "domcontentloaded",
      timeout: 90000,
    });
    const start = Date.now();
    const cap = shot.width < 500 ? 3000 : 30000;
    while (!held && Date.now() - start < cap) {
      await page.waitForTimeout(500);
    }
    console.log("SETTLED", shot.name, held ? "held" : "not-held");
    await page.waitForTimeout(400);
    const file = `${outDir}/${shot.name}.jpg`;
    if (shot.width < 500) {
      const png = `/tmp/lr15-${shot.name}.png`;
      await page.screenshot({
        path: png,
        type: "png",
        animations: "allow",
        timeout: 30000,
      });
      execFileSync("python3", [
        "-c",
        "from PIL import Image\n" +
          `Image.open(${JSON.stringify(png)}).convert('RGB').save(${JSON.stringify(file)}, quality=82, optimize=True)\n`,
      ]);
    } else {
      await page.screenshot({
        path: file,
        type: "jpeg",
        quality: 82,
        animations: "allow",
        timeout: 30000,
      });
    }
    console.log("SHOT", file);
  } finally {
    await browser.close().catch(() => {});
  }
}

for (const shot of shots) {
  if (only && !shot.name.includes(only)) continue;
  await one(shot);
}
console.log("city frames done");
