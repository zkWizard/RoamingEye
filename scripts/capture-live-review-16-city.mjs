// City frames for Live Review 16. One browser per shot.
// A 1440-wide city screenshot does not return while SwiftShader is still
// drawing, so the desktop loop stops once the photo has had time to paint.
// A phone frame returns on its own.
//
//   ONLY=desk-paris node scripts/capture-live-review-16-city.mjs
import { execFileSync } from "node:child_process";
import { chromium } from "@playwright/test";

const LIVE = "https://roamingeye.org";
const outDir = "docs/live-review-16";

const PARIS =
  "#layer=ndvi&t=2026-11&lat=48.66733&lon=2.35300&alt=-0.005054&pitch=55.0&place=48.8581%2C2.3530%2C48.8481%2C48.8681%2C2.3430%2C2.3630%2C%2CParis&q=Paris";
const TOKYO =
  "#layer=ndvi&t=2026-11&lat=35.50485&lon=139.74950&alt=-0.004301&pitch=55.0&place=35.6870%2C139.7495%2C35.6770%2C35.6970%2C139.7395%2C139.7595%2C%2CTokyo&q=Tokyo";

const shots = [
  { name: "desk-paris", width: 1440, height: 900, theme: "dark", hash: PARIS },
  { name: "desk-tokyo", width: 1440, height: 900, theme: "dark", hash: TOKYO },
  { name: "phone-paris", width: 390, height: 844, theme: "dark", hash: PARIS },
  {
    name: "phone-credit",
    width: 390,
    height: 844,
    theme: "dark",
    hash: PARIS,
    openDock: true,
  },
  {
    name: "phone-credit-light",
    width: 390,
    height: 844,
    theme: "light",
    hash: PARIS,
    openDock: true,
  },
  { name: "phone-tokyo", width: 390, height: 844, theme: "dark", hash: TOKYO },
];

const only = process.env.ONLY ?? "";

async function one(shot) {
  console.log("BEGIN", shot.name);
  const launchArgs = [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--disable-features=CDPScreenshotNewSurface",
  ];
  if (process.env.BLOCK_BUILDINGS === "1") {
    launchArgs.push(
      "--host-resolver-rules=MAP tiles.overturemaps.org 127.0.0.1, MAP tiles.openfreemap.org 127.0.0.1"
    );
  }
  const browser = await chromium.launch({
    headless: true,
    args: launchArgs,
  });
  const context = await browser.newContext({
    viewport: { width: shot.width, height: shot.height },
    deviceScaleFactor: 1,
    colorScheme: shot.theme,
    hasTouch: shot.width < 500,
    isMobile: shot.width < 500,
  });
  if (process.env.WARM === "1") {
    const warm = await context.newPage();
    await warm.goto(
      new URL(shot.hash.replace(/&place=[^&]*/, ""), `${LIVE}/`).href,
      { waitUntil: "domcontentloaded", timeout: 90000 }
    );
    await warm.waitForTimeout(16000);
    await warm.close().catch(() => {});
    console.log("WARMED", shot.name);
  }
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  await page.addInitScript(
    ({ mode, wide, holdAt }) => {
      window.__holdAt = holdAt;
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
      if (!wide) return;
      // three.js queues the next frame before it draws. Cancelling that
      // frame leaves the screenshot waiting for a present that never comes.
      // Skip the draw instead, so the queued frame returns at once and the
      // last painted city stays on the canvas.
      const orig = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb) =>
        orig((time) => {
          if (window.__stopFrames) return;
          cb(time);
        });
      const arm = window.setInterval(() => {
        const holdAt = Number(window.__holdAt || 7000);
        if (window.performance.now() < holdAt) return;
        window.clearInterval(arm);
        window.__stopFrames = true;
        window.console.error("HELD");
      }, 300);
    },
    {
      mode: shot.theme,
      wide: shot.width >= 700,
      holdAt: process.env.HOLD_AT ? Number(process.env.HOLD_AT) : 7000,
    }
  );
  let held = false;
  page.on("console", (msg) => {
    if (msg.text().includes("HELD")) held = true;
  });
  try {
    const hash =
      shot.width < 500 ? shot.hash : shot.hash.replace(/&place=[^&]*/, "");
    await page.goto(new URL(hash, `${LIVE}/`).href, {
      waitUntil: "domcontentloaded",
      timeout: 90000,
    });
    await page
      .addStyleTag({
        content:
          ".place-insights,.near-here,#hover-tooltip{display:none !important}",
      })
      .catch(() => {});
    const start = Date.now();
    const cap = shot.width < 500 ? 18000 : 30000;
    while (!held && Date.now() - start < cap) {
      await page.waitForTimeout(500);
    }
    if (shot.openDock) {
      const collapsed = await page.evaluate(() =>
        document.querySelector("#controls")?.classList.contains("is-collapsed")
      );
      if (collapsed) {
        await page.locator("#hud-collapse").click({ timeout: 8000 });
        await page.waitForTimeout(500);
      }
    }
    console.log("SETTLED", shot.name, held ? "held" : "not-held");
    await page.waitForTimeout(300);
    const file = `${outDir}/${shot.name}.jpg`;
    if (shot.width < 500) {
      const png = `/tmp/lr16-${shot.name}.png`;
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
      try {
        await page.screenshot({
          path: file,
          type: "jpeg",
          quality: 82,
          animations: "disabled",
          timeout: 15000,
        });
      } catch (error) {
        console.log("SCREENSHOT_FALLBACK", String(error).split("\n")[0]);
        const client = await page.context().newCDPSession(page);
        const shot = await client.send("Page.captureScreenshot", {
          format: "jpeg",
          quality: 82,
          fromSurface: false,
          captureBeyondViewport: false,
        });
        const { writeFileSync } = await import("node:fs");
        writeFileSync(file, Buffer.from(shot.data, "base64"));
      }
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
