// Before and after frames of the station path and the phone card.
// FRAME_PHASE=before|after  FRAME_PORT=5173
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const outDir = "docs/iss-polish-preview";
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

async function boot(page) {
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
  });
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
    { timeout: 45_000 }
  );
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
}

async function ask(page) {
  const input = page.locator(".search__input");
  await input.click();
  await input.fill("where is the ISS now");
  await page.waitForTimeout(400);
  await input.press("Enter");
  const answer = page.locator(".answer-card:not([hidden])");
  await answer.waitFor({ state: "visible", timeout: 90_000 });
  await page.waitForFunction(
    () => {
      const card = document.querySelector(".answer-card");
      if (!card || card.hidden) return false;
      const text = card.textContent ?? "";
      return /space station/i.test(text) && !/Finding|Checking/i.test(text);
    },
    null,
    { timeout: 90_000 }
  );
  await page
    .locator(".entity-card:not([hidden])")
    .first()
    .waitFor({ state: "visible", timeout: 20_000 })
    .catch(() => undefined);
}

async function settled(page) {
  await page.waitForFunction(
    () => {
      const hash = window.location.hash;
      const alt = /(?:^|[#&])alt=([^&]+)/.exec(hash)?.[1];
      return !!alt && Number(alt) > 1;
    },
    null,
    { timeout: 25_000 }
  );
  let last = "";
  for (let i = 0; i < 8; i++) {
    const hash = await page.evaluate(() => window.location.hash);
    if (hash === last && i > 2) break;
    last = hash;
    await page.waitForTimeout(700);
  }
  await page.waitForTimeout(14000);
}

async function shoot(page, file) {
  const boxes = await page.evaluate(() => {
    const box = (sel) => {
      const node = document.querySelector(sel);
      if (!(node instanceof window.HTMLElement) || node.hidden) return null;
      const r = node.getBoundingClientRect();
      return {
        x: Math.round(r.x),
        y: Math.round(r.y),
        w: Math.round(r.width),
        h: Math.round(r.height),
      };
    };
    return {
      card: box(".entity-card"),
      orbit: box(".tilt-dock__orbit"),
      tilt: box(".tilt-dock__3d"),
      north: box(".tilt-dock__compass"),
    };
  });
  await page.screenshot({ path: file, type: "jpeg", quality: 74 });
  console.log(file, JSON.stringify(boxes));
}

for (const view of views) {
  const page = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
  });
  await boot(page);
  await ask(page);
  await settled(page);
  await shoot(page, `${outDir}/${phase}-${view.name}-iss.jpg`);
  await page.close();
}

await browser.close();
