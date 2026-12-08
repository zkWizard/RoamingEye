// Regenerate docs/tour-cinema-mode-preview shots.
// Usage: npm run dev, then node scripts/capture-tour-cinema-preview.mjs
// FRAME_PHASE=before writes before-*.png. The default is after.
// FRAME_PORT defaults to 5173.
// FRAME_VIEW=desktop-1440x900 or phone-390x844 limits the window.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const viewFilter = process.env.FRAME_VIEW ?? "all";
const outDir = "docs/tour-cinema-mode-preview";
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
].filter((view) => viewFilter === "all" || view.name === viewFilter);

// Same edges shotFrame.ts measures, so the safe-area numbers stay honest.
function measureOcclusion() {
  const visible = (el) => {
    if (!(el instanceof window.HTMLElement) || el.hidden) return false;
    const style = window.getComputedStyle(el);
    return style.display !== "none" && style.visibility !== "hidden";
  };
  const width = window.innerWidth;
  const height = window.innerHeight;
  const occlude = { top: 0, right: 0, bottom: 0, left: 0 };
  const cinema = document.documentElement.dataset.tourCinema === "1";
  const skip = new Set([".toolbar", ".search", ".actions"]);
  const absorb = (el) => {
    if (!visible(el)) return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 8 || rect.height < 8) return;
    if (rect.width < 120 && rect.height < 120) return;
    const widthFrac = rect.width / width;
    const heightFrac = rect.height / height;
    const touchesLeft = rect.left < width * 0.08;
    const touchesRight = rect.right > width * 0.92;
    const column = rect.width >= 160 && rect.height > 80 && widthFrac < 0.55;
    if (touchesLeft && !touchesRight && column) {
      occlude.left = Math.max(occlude.left, rect.right / width);
    }
    if (touchesRight && !touchesLeft && column) {
      occlude.right = Math.max(occlude.right, (width - rect.left) / width);
    }
    if (rect.top < height * 0.16 && widthFrac > 0.45 && heightFrac < 0.4) {
      occlude.top = Math.max(occlude.top, rect.bottom / height);
    }
    if (widthFrac > 0.55 && rect.top > height * 0.34) {
      occlude.bottom = Math.max(occlude.bottom, (height - rect.top) / height);
    }
  };
  const take = (selector) => {
    if (cinema && skip.has(selector)) return;
    const el = document.querySelector(selector);
    if (el instanceof window.HTMLElement) absorb(el);
  };
  take(".stories__card");
  take(".toolbar");
  take(".overlay--bottom");
  take(".overlay--top");
  take(".search");
  take(".actions");
  const band = (selector) => {
    if (cinema && skip.has(selector)) return;
    const el = document.querySelector(selector);
    if (!(el instanceof window.HTMLElement) || !visible(el)) return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 8) return;
    if (rect.top > height * 0.2) return;
    occlude.top = Math.max(occlude.top, rect.bottom / height);
  };
  band(".brand");
  band(".search");
  band(".actions");
  const round = (value) => Math.round(value * 1000) / 1000;
  return {
    top: round(occlude.top),
    right: round(occlude.right),
    bottom: round(occlude.bottom),
    left: round(occlude.left),
    cinema,
  };
}

async function shoot(view) {
  const page = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
    isMobile: view.width < 500,
    hasTouch: view.width < 500,
  });
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
  });
  await page.goto(`http://127.0.0.1:${port}/#story=saharan-dust-2020`, {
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
    { timeout: 90000 }
  );
  const intro = page.locator("#intro-skip");
  if (await intro.isVisible().catch(() => false)) await intro.click();
  await page.waitForFunction(
    () => {
      if (document.querySelector('button[title="Resume the tour"]'))
        return true;
      const pause = document.querySelector('button[title="Pause the tour"]');
      const caption = document.querySelector(".stories__caption");
      const strip = document.querySelector(".stories__expand-caption");
      const line =
        caption instanceof window.HTMLElement && !caption.hidden
          ? caption
          : strip instanceof window.HTMLElement && !strip.hidden
            ? strip
            : null;
      if (!(pause instanceof window.HTMLButtonElement) || !line) return false;
      if (!line.textContent?.trim()) return false;
      pause.click();
      return false;
    },
    null,
    { timeout: 40000 }
  );
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
  const skip = page.locator('button[title="Skip to the next part"]');
  await skip.click();
  await page.waitForTimeout(2200);
  const occlusion = await page.evaluate(measureOcclusion);
  const path = `${outDir}/${phase}-${view.name}.png`;
  await page.screenshot({ path, timeout: 60000 });
  console.log(`wrote ${path}`);
  console.log(`occlusion ${view.name} ${JSON.stringify(occlusion)}`);
  await page.close();
}

for (const view of views) await shoot(view);
await browser.close();
