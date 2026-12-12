// After shots for the dock play mark and the desktop Near here list.
// Usage: npm run dev, then node scripts/capture-dock-near-preview.mjs
// FRAME_PORT defaults to 5173.
import { chromium } from "@playwright/test";
import { execFile } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const port = process.env.FRAME_PORT ?? "5173";
const outDir = "docs/dock-near-preview";
await mkdir(outDir, { recursive: true });

const glArgs = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
];

function launch() {
  return chromium.launch({ args: glArgs });
}

const browser = await launch();

async function boot(page, hash, theme) {
  await page.addInitScript((saved) => {
    try {
      window.localStorage.setItem("roamingeye:stories-welcome", "done");
      window.localStorage.setItem("roamingeye:time-hint", "done");
      window.localStorage.setItem("roamingeye:theme", saved);
    } catch {
      /* a fresh profile is already empty */
    }
  }, theme);
  await page.emulateMedia({ colorScheme: theme });
  await page.goto(`http://127.0.0.1:${port}/${hash}`, {
    waitUntil: "domcontentloaded",
  });
  await page.waitForFunction(
    () => {
      const loader = document.querySelector("#loader");
      return (
        window.__APP_READY__ === true &&
        !!loader &&
        globalThis.getComputedStyle(loader).visibility === "hidden"
      );
    },
    null,
    { timeout: 90000 }
  );
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate((saved) => {
    document.documentElement.setAttribute("data-theme", saved);
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  }, theme);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
}

async function shot(page, name) {
  // Playwright's own JPEG pass drops a light button face on this machine.
  // A PNG of the same frame keeps it, and Pillow writes the JPEG from that.
  const png = `/tmp/dock-near-${name}.png`;
  const file = `${outDir}/${name}.jpg`;
  await page.screenshot({ path: png, type: "png", animations: "disabled" });
  await execFileAsync("python3", [
    "-c",
    "from PIL import Image\n" +
      "Image.open(" +
      JSON.stringify(png) +
      ").convert('RGB').save(" +
      JSON.stringify(file) +
      ", quality=82)\n",
  ]);
  console.log("wrote", file);
}

async function openSaveVideo(page, phone) {
  if (phone) {
    await page.locator("#more-button").click();
    await page.locator("#map-overlays-link").click();
    await page.locator("#toolbar").waitFor();
  }
  const save = page
    .locator(".view-card__action", { hasText: "Save video" })
    .first();
  await save.waitFor({ state: "visible", timeout: 15000 });
  await save.click();
  await page
    .locator(".timeline__play.is-playing")
    .waitFor({ state: "visible", timeout: 20000 });
  await page.waitForTimeout(600);
}

async function playMark(page) {
  return page.evaluate(() => {
    const button = document.querySelector(".timeline__play");
    if (!button) return null;
    const svg = button.querySelector("path, rect");
    const shape = svg ? globalThis.getComputedStyle(svg) : null;
    const box = button.getBoundingClientRect();
    return {
      playing: button.classList.contains("is-playing"),
      recording: !!button.closest(".timeline.is-recording"),
      fill: shape ? shape.fill : "",
      w: Math.round(box.width),
      h: Math.round(box.height),
    };
  });
}

async function nearList(page) {
  await page.waitForFunction(
    () => {
      const card = document.querySelector(".near-here:not([hidden])");
      const text = card?.textContent ?? "";
      return (
        text.includes("km") ||
        text.includes("Nothing else nearby") ||
        text.includes("Near here")
      );
    },
    null,
    { timeout: 30000 }
  );
  await page.waitForTimeout(800);
  return page.evaluate(() => {
    const card = document.querySelector(".near-here");
    if (!card) return null;
    const cardBox = card.getBoundingClientRect();
    const rows = [...card.querySelectorAll(".near-here__item")].map((row) => {
      const box = row.getBoundingClientRect();
      const detail = row.querySelector(".near-here__detail");
      const detailBox = detail?.getBoundingClientRect();
      return {
        title: row.querySelector(".near-here__item-title")?.textContent ?? "",
        detail: detail?.textContent ?? "",
        bottom: Math.round(box.bottom),
        detailBottom: detailBox ? Math.round(detailBox.bottom) : null,
      };
    });
    return {
      top: Math.round(cardBox.top),
      bottom: Math.round(cardBox.bottom),
      height: Math.round(cardBox.height),
      more: card.classList.contains("is-more"),
      maxHeight: card.style.maxHeight,
      rows: rows.length,
      third: rows[2] ?? null,
      scroll: card.scrollHeight - card.scrollTop - card.clientHeight > 2,
    };
  });
}

const views = [
  { name: "desktop-1440x900", width: 1440, height: 900, phone: false },
  { name: "phone-390x844", width: 390, height: 844, phone: true },
];

for (const theme of ["dark", "light"]) {
  for (const view of views) {
    // A screenshot wedges SwiftShader for later pages in the same browser,
    // and the dock button then paints the wrong face. One browser per shot.
    const shotBrowser = await launch();
    const page = await shotBrowser.newPage({
      viewport: { width: view.width, height: view.height },
      deviceScaleFactor: 1,
      colorScheme: theme,
      hasTouch: view.phone,
      isMobile: view.phone,
    });
    await boot(
      page,
      "?shot=dock#layer=ndvi&t=2024-06&lat=10&lon=-60&alt=2.4",
      theme
    );
    await openSaveVideo(page, view.phone);
    const mark = await playMark(page);
    const themeBit = theme === "light" ? "light-" : "";
    console.log("play", theme, view.name, JSON.stringify(mark));
    await shot(page, `after-${themeBit}save-video-${view.name}`);
    await shotBrowser.close();
  }
}

if (process.env.FRAME_PART === "play") {
  await browser.close();
  process.exit(0);
}

if (process.env.FRAME_PART === "phone") {
  await browser.close();
  const phoneBrowser = await launch();
  const phone = await phoneBrowser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    colorScheme: "dark",
    hasTouch: true,
    isMobile: true,
  });
  await boot(phone, "#lat=35.68&lon=139.69&alt=0.08", "dark");
  console.log("near phone", JSON.stringify(await nearList(phone)));
  await shot(phone, "after-near-here-phone-390x844");
  await phoneBrowser.close();
  process.exit(0);
}

const desk = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  colorScheme: "dark",
});
await boot(desk, "#lat=35.68&lon=139.69&alt=0.08", "dark");
console.log("near alone", JSON.stringify(await nearList(desk)));
await shot(desk, "after-near-here-desktop-1440x900");
await desk.close();

const volcano = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  colorScheme: "dark",
});
await boot(volcano, "#lat=35.68&lon=139.69&alt=0.08", "dark");
await nearList(volcano);

await volcano.evaluate(() => {
  const button = document.querySelector('[data-overlay="volcanoes"]');
  if (button && button.getAttribute("aria-pressed") !== "true") button.click();
});
await volcano.waitForTimeout(1000);
const fuji = await volcano.evaluate(() => {
  const DEG = Math.PI / 180;
  const F = 1 / 298.257223563;
  const polar = (1 - F) * (1 - F);
  const globeLat = (geodetic) =>
    (Math.atan(Math.tan(geodetic * DEG) * polar) * 180) / Math.PI;
  const toVec = (lat, lon, radius) => {
    const phi = (90 - lat) * DEG;
    const theta = (lon + 180) * DEG;
    return [
      -radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi),
      radius * Math.sin(phi) * Math.sin(theta),
    ];
  };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const norm = (a) => {
    const n = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / n, a[1] / n, a[2] / n];
  };
  const eye = toVec(35.68, 139.69, 1.08);
  const zAxis = norm(eye);
  const xAxis = norm(cross([0, 1, 0], zAxis));
  const yAxis = cross(zAxis, xAxis);
  const marker = toVec(globeLat(35.361), 138.728, 1.005);
  const rel = sub(marker, eye);
  const camX = dot(rel, xAxis);
  const camY = dot(rel, yAxis);
  const camZ = dot(rel, zAxis);
  const f = 1 / Math.tan((22.5 * Math.PI) / 180);
  const canvas = document.querySelector("canvas");
  if (!canvas) return { error: "no-canvas" };
  const rect = canvas.getBoundingClientRect();
  const aspect = rect.width / rect.height;
  const ndcX = (camX * f) / (-camZ * aspect);
  const ndcY = (camY * f) / -camZ;
  const x = rect.left + (ndcX * 0.5 + 0.5) * rect.width;
  const y = rect.top + (-ndcY * 0.5 + 0.5) * rect.height;
  const top = document.elementFromPoint(x, y);
  if (top && top.id === "globe") {
    for (const type of ["pointerdown", "pointerup"]) {
      top.dispatchEvent(
        new window.PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          clientX: x,
          clientY: y,
          button: 0,
          pointerId: 1,
          pointerType: "mouse",
          isPrimary: true,
        })
      );
    }
  }
  return { x: Math.round(x), y: Math.round(y), hit: top?.id || "none" };
});
console.log("fuji", JSON.stringify(fuji));
await volcano.waitForTimeout(1800);
console.log("near volcano", JSON.stringify(await nearList(volcano)));
const title = await volcano
  .locator(".entity-card:not([hidden]) .entity-card__title")
  .textContent()
  .catch(() => "");
console.log("card", (title || "").trim());
await shot(volcano, "after-volcano-desktop-1440x900");
await volcano.close();

const phone = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  colorScheme: "dark",
  hasTouch: true,
  isMobile: true,
});
await boot(phone, "#lat=35.68&lon=139.69&alt=0.08", "dark");
console.log("near phone", JSON.stringify(await nearList(phone)));
await shot(phone, "after-near-here-phone-390x844");
await phone.close();

await browser.close();
