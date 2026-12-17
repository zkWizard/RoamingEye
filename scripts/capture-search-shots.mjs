// Shots for the search place card.
// FRAME_PHASE=before|after  FRAME_ONLY=empty|typing|paris|tokyo|hurricanes
// One browser per shot. Dark theme. Tiles get short waits, not one long lock.
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const only = process.env.FRAME_ONLY ?? "all";
const port = process.env.FRAME_PORT ?? "5173";
const prefix = process.env.FRAME_PREFIX ?? "";
const outDir = "docs/shots/search";
await mkdir(outDir, { recursive: true });

const shots = (
  prefix === "r2"
    ? [
        { id: "typing", view: "desktop", width: 1440, height: 900 },
        { id: "tokyo", view: "desktop", width: 1440, height: 900 },
        { id: "tokyo", view: "phone", width: 390, height: 844 },
        { id: "hurricanes", view: "desktop", width: 1440, height: 900 },
        { id: "hurricanes", view: "phone", width: 390, height: 844 },
      ]
    : [
        { id: "empty", view: "desktop", width: 1440, height: 900 },
        { id: "typing", view: "desktop", width: 1440, height: 900 },
        { id: "paris", view: "desktop", width: 1440, height: 900 },
        { id: "tokyo", view: "phone", width: 390, height: 844 },
        { id: "hurricanes", view: "desktop", width: 1440, height: 900 },
      ]
).filter((shot) => only === "all" || only === shot.id)
  .filter(
    (shot) =>
      !process.env.FRAME_VIEW || process.env.FRAME_VIEW === shot.view
  );

async function boot(page) {
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
    window.localStorage.setItem("roamingeye:theme", "dark");
  });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(`http://127.0.0.1:${port}/`, {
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
    { timeout: 60_000 }
  );
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
  await page.waitForTimeout(1500);
}

async function settle(page, ms) {
  const slice = 2000;
  for (let left = ms; left > 0; left -= slice) {
    await page.waitForTimeout(Math.min(slice, left));
    // A flying globe can lock the page. Do not wait on that lock.
    await Promise.race([
      page.evaluate(() => document.visibilityState).catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, 800)),
    ]);
  }
}

async function savePng(page, file) {
  try {
    await page.screenshot({
      path: file,
      type: "png",
      animations: "allow",
      timeout: 12_000,
    });
    return;
  } catch (error) {
    console.log(
      "screenshot wait failed",
      error instanceof Error ? error.message : error
    );
  }
  const client = await page.context().newCDPSession(page);
  try {
    const shot = await Promise.race([
      client.send("Page.captureScreenshot", { format: "png" }),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("cdp timeout")), 8000)
      ),
    ]);
    await writeFile(file, Buffer.from(shot.data, "base64"));
  } finally {
    await client.detach().catch(() => {});
  }
}

async function hashView(page) {
  const raw = await Promise.race([
    page.evaluate(() => location.hash),
    new Promise((resolve) => setTimeout(() => resolve(""), 1500)),
  ]);
  const params = new URLSearchParams(String(raw).replace(/^#/, ""));
  return {
    raw: String(raw),
    lat: Number(params.get("lat")),
    lon: Number(params.get("lon")),
    alt: Number(params.get("alt")),
  };
}

/** Wait until the camera hash matches. A locked draw must not block the wait. */
async function waitForView(page, match, ms) {
  const start = Date.now();
  let last = await hashView(page);
  while (Date.now() - start < ms) {
    if (match(last)) return last;
    await page.waitForTimeout(400);
    last = await hashView(page);
  }
  return last;
}

async function holdSoon(page, ms) {
  await Promise.race([
    page
      .evaluate((delay) => {
        window.setTimeout(() => {
          window.__stopFrames = true;
        }, delay);
      }, ms)
      .catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, 1500)),
  ]);
}

async function run(shot) {
  const browser = await chromium.launch({
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  });
  const page = await browser.newPage({
    viewport: { width: shot.width, height: shot.height },
    deviceScaleFactor: 1,
  });
  page.setDefaultTimeout(25_000);
  try {
    await boot(page);
    const input = page.locator(".search__input");
    if (shot.id === "empty") {
      await input.click();
      await page
        .locator(".search__results.is-open")
        .waitFor({ timeout: 10_000 });
      await settle(page, 2000);
    } else if (shot.id === "typing") {
      await input.click();
      await input.fill("volcanoes");
      await page
        .locator(".search__result-name", { hasText: /^Volcanoes$/ })
        .first()
        .waitFor({ timeout: 10_000 });
      await settle(page, 1500);
    } else if (shot.id === "paris" || shot.id === "tokyo") {
      const place = shot.id === "paris" ? "Paris" : "Tokyo";
      await input.click();
      await input.fill(place);
      const row = page
        .locator(".search__result-name", { hasText: new RegExp(`^${place}$`) })
        .first();
      await row.waitFor({ timeout: 20_000 });
      if (prefix !== "r2") await holdSoon(page, 7000);
      await row.click();
      if (phase === "after") {
        await page
          .locator("aside.searched-place")
          .waitFor({ state: "visible", timeout: 15_000 });
        await page
          .locator(".searched-place__weather, .searched-place__time")
          .first()
          .waitFor({ state: "visible", timeout: 12_000 })
          .catch(() => {});
      }
      if (shot.id === "tokyo" && prefix === "r2") {
        // The card used to be photographed before the globe arrived.
        // Wait until the hash is over Tokyo, then take the frame at once.
        const view = await waitForView(
          page,
          (camera) =>
            Number.isFinite(camera.lat) &&
            Math.abs(camera.lat - 35.7) < 3 &&
            Number.isFinite(camera.lon) &&
            Math.abs(camera.lon - 139.7) < 5 &&
            Number.isFinite(camera.alt) &&
            camera.alt < 0.25,
          22_000
        );
        console.log("TOKYO VIEW", view.raw);
      } else if (shot.id !== "tokyo") {
        await settle(page, 8000);
      }
    } else if (shot.id === "hurricanes") {
      await input.click();
      await input.fill("hurricanes");
      const row = page
        .locator(".search__result-name", { hasText: /^Hurricanes$/ })
        .first();
      await row.waitFor({ timeout: 10_000 });
      if (prefix === "r2") {
        await row.click();
        await page
          .locator("aside.searched-place")
          .waitFor({ state: "visible", timeout: 20_000 });
        await page
          .locator("aside.searched-place")
          .getByText("Storms on the ocean right now")
          .waitFor({ timeout: 15_000 });
        const view = await waitForView(
          page,
          (camera) =>
            Number.isFinite(camera.alt) &&
            camera.alt > 0.4 &&
            camera.alt < 1.5,
          18_000
        );
        console.log("STORM VIEW", shot.view, view.raw);
        await settle(page, shot.view === "phone" ? 3000 : 5000);
      } else if (phase === "after") {
        await page
          .getByText("Storms on the ocean right now")
          .first()
          .waitFor({ timeout: 10_000 });
        await settle(page, 2000);
      } else {
        await settle(page, 2000);
      }
    }
    const file =
      prefix === "r2"
        ? `${outDir}/r2-${shot.id}-${shot.view}.png`
        : `${outDir}/${phase}-${shot.id}-${shot.view}.png`;
    await savePng(page, file);
    const hash = await Promise.race([
      page.evaluate(() => location.hash),
      new Promise((resolve) => setTimeout(() => resolve(""), 1500)),
    ]);
    console.log("SHOT", file, hash);
  } finally {
    await Promise.race([
      browser.close(),
      new Promise((resolve) => setTimeout(resolve, 5000)),
    ]);
  }
}

for (const shot of shots) {
  console.log("START", phase, shot.id);
  try {
    await run(shot);
  } catch (error) {
    console.log(
      "MISS",
      phase,
      shot.id,
      error instanceof Error ? error.message : error
    );
  }
}
