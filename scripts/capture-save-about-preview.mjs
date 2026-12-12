// Before and after shots of Save video and About this layer.
// Usage: npm run dev, then node scripts/capture-save-about-preview.mjs
// FRAME_PHASE=before writes before-*.jpg. The default is after.
// FRAME_PORT defaults to 5173. FRAME_THEME=light writes a light set.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const theme = process.env.FRAME_THEME === "light" ? "light" : "dark";
const outDir = "docs/save-about-preview";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

const views = [
  { name: "desktop-1440x900", width: 1440, height: 900, phone: false },
  { name: "phone-390x844", width: 390, height: 844, phone: true },
];

async function boot(page, hash) {
  await page.addInitScript((saved) => {
    try {
      window.localStorage.setItem("roamingeye:stories-welcome", "done");
      window.localStorage.setItem("roamingeye:theme", saved);
    } catch {
      /* a fresh profile is already empty */
    }
  }, theme);
  await page.goto(`http://127.0.0.1:${port}/?shot=save-about${hash}`, {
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
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
}

function fileName(name) {
  const themeBit = theme === "light" ? "-light" : "";
  return `${outDir}/${phase}${themeBit}-${name}.jpg`;
}

async function save(page, name) {
  const file = fileName(name);
  await page.screenshot({ path: file, type: "jpeg", quality: 82 });
  console.log("wrote", file);
}

async function openMap(page) {
  await page.locator("#more-button").click();
  await page.locator("#map-overlays-link").click();
  await page.locator("#toolbar").waitFor();
  await page.waitForTimeout(300);
}

async function closeMap(page) {
  const close = page.getByRole("button", { name: "Close map" });
  if (await close.isVisible().catch(() => false)) await close.click();
}

async function clickSaveVideo(page, phone) {
  if (phone) await openMap(page);
  const save = page
    .locator(".view-card__action", { hasText: "Save video" })
    .first();
  await save.waitFor({ state: "visible", timeout: 15000 });
  await save.click();
}

async function openAbout(page) {
  const info = page.locator("#hud-info");
  await info.waitFor({ state: "visible" });
  await info.click();
}

async function measure(page) {
  return page.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const style = globalThis.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden")
        return null;
      if (r.width < 2 || r.height < 2) return null;
      return {
        top: Math.round(r.top),
        right: Math.round(r.right),
        bottom: Math.round(r.bottom),
        left: Math.round(r.left),
        w: Math.round(r.width),
        h: Math.round(r.height),
      };
    };
    const sheet = document.querySelector(".reader-sheet:not([hidden])");
    const close = sheet?.querySelector(".reader-sheet__close");
    const closeStyle = close ? globalThis.getComputedStyle(close) : null;
    const sheetStyle = sheet ? globalThis.getComputedStyle(sheet) : null;
    return {
      sheet: box(".reader-sheet:not([hidden])"),
      close: box(".reader-sheet__close"),
      cancel: box(".reader-sheet__cancel:not([hidden])"),
      dock: box(".overlay--bottom"),
      tilt: box(".tilt-dock"),
      text: sheet ? sheet.innerText.replace(/\s+\n/g, "\n").trim() : "",
      closeH: close ? Math.round(close.getBoundingClientRect().height) : 0,
      outline: closeStyle ? closeStyle.outlineStyle : "",
      bg: sheetStyle ? sheetStyle.backgroundColor : "",
      fg: sheetStyle ? sheetStyle.color : "",
      theme: document.documentElement.getAttribute("data-theme"),
    };
  });
}

const report = [];

for (const view of views) {
  const page = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
    colorScheme: theme,
    hasTouch: view.phone,
    isMobile: view.phone,
  });
  await boot(page, "#layer=ndvi&t=2024-06&lat=10&lon=-60&alt=2.4");

  await clickSaveVideo(page, view.phone);
  const sheet = page.locator(".reader-sheet:not([hidden])");
  const appeared = await sheet
    .waitFor({ state: "visible", timeout: 4000 })
    .then(() => true)
    .catch(() => false);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(appeared ? 1600 : 400);
  const saveMeasure = await measure(page);
  report.push({ view: view.name, shot: "save-video", ...saveMeasure });
  await save(page, `save-video-${view.name}`);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);

  await page.goto("about:blank");
  await boot(page, "#layer=ndvi&t=2024-06&lat=10&lon=-60&alt=2.4");
  if (view.phone) {
    const collapse = page.locator("#hud-collapse");
    if ((await collapse.getAttribute("aria-expanded")) === "false") {
      await collapse.click();
    }
  }
  await openAbout(page);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  report.push({
    view: view.name,
    shot: "about-greenery",
    ...(await measure(page)),
  });
  await save(page, `about-greenery-${view.name}`);
  await page.keyboard.press("Escape");

  await page.goto("about:blank");
  await boot(page, "#layer=ndvi&t=2024-06&lat=10&lon=-60&alt=2.4");
  if (view.phone) await openMap(page);
  const live = page.locator(".toolbar__fold--live > summary");
  if ((await live.getAttribute("aria-expanded")) !== "true") {
    const open = await page
      .locator(".toolbar__fold--live")
      .evaluate((el) => el.open);
    if (!open) await live.click();
  }
  const today = page.locator('[data-overlay="today-earth"]');
  await today.click();
  if (view.phone) await closeMap(page);
  await page.waitForTimeout(1200);
  if (view.phone) {
    const collapse = page.locator("#hud-collapse");
    if ((await collapse.getAttribute("aria-expanded")) === "false") {
      await collapse.click();
    }
  }
  await openAbout(page);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  report.push({
    view: view.name,
    shot: "about-today",
    ...(await measure(page)),
  });
  await save(page, `about-today-${view.name}`);

  await page.close();
}

console.log(JSON.stringify(report, null, 2));
await browser.close();
