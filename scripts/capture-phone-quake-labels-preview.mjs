// Capture quake-answer frames. FRAME_PHASE=before|after
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const outDir = "docs/phone-quake-labels-preview";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

const views = [
  { name: "phone-390x844", width: 390, height: 844 },
  { name: "phone-360x780", width: 360, height: 780 },
  { name: "desktop-1440x900", width: 1440, height: 900 },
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

async function askQuakes(page) {
  const input = page.locator(".search__input");
  await input.click();
  await input.fill("how many earthquakes today");
  const row = page.locator(".search__result", {
    hasText: "How many earthquakes today",
  });
  await row.waitFor({ state: "visible", timeout: 15_000 });
  await input.press("Enter");
  await page.waitForFunction(
    () => {
      const card = document.querySelector(".answer-card");
      if (!(card instanceof window.HTMLElement) || card.hidden) return false;
      const text = card.textContent ?? "";
      return /earthquake/i.test(text) && !/Checking/i.test(text);
    },
    null,
    { timeout: 45_000 }
  );
}

for (const view of views) {
  const page = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
  });
  await boot(page);
  await askQuakes(page);
  await page.waitForTimeout(7000);
  const file = `${outDir}/${phase}-${view.name}.jpg`;
  await page.screenshot({ path: file, type: "jpeg", quality: 74 });
  const state = await page.evaluate(() => {
    const card = document.querySelector(".answer-card");
    const text =
      card instanceof window.HTMLElement
        ? (card.textContent ?? "").replace(/\s+/g, " ").trim()
        : "";
    const hash = window.location.hash;
    const alt = /(?:^|[#&])alt=([^&]+)/.exec(hash)?.[1] ?? "";
    const lat = /(?:^|[#&])lat=([^&]+)/.exec(hash)?.[1] ?? "";
    const lon = /(?:^|[#&])lon=([^&]+)/.exec(hash)?.[1] ?? "";
    const dock = document.querySelector("#controls");
    const dockBox = dock?.getBoundingClientRect();
    const cardBox = card?.getBoundingClientRect();
    return {
      text: text.slice(0, 220),
      alt,
      lat,
      lon,
      dockTop: dockBox ? Math.round(dockBox.top) : null,
      dockH: dockBox ? Math.round(dockBox.height) : null,
      cardBottom: cardBox ? Math.round(cardBox.bottom) : null,
      borders: document
        .querySelector('[data-overlay="borders"]')
        ?.getAttribute("aria-pressed"),
    };
  });
  console.log(file, JSON.stringify(state));
  await page.close();
}

await browser.close();
