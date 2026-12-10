// After shots for the named quake marks. The before shots are the #1433
// frames that were saved before the discs were drawn.
// Usage: npm run dev, then node scripts/capture-quake-marks-restore-preview.mjs
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { waitForNamedQuakeMarks } from "./wait-for-quake-marks.mjs";

const port = process.env.FRAME_PORT ?? "5173";
const outDir = "docs/quake-marks-restore-preview";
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

for (const view of views) {
  const page = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
  });
  await boot(page);
  const input = page.locator(".search__input");
  await input.click();
  await input.fill("how many earthquakes today");
  const row = page
    .locator(".search__result", { hasText: "How many earthquakes today" })
    .first();
  await row.waitFor({ state: "visible", timeout: 15_000 });
  await row.click();
  await page.waitForFunction(
    () => {
      const card = document.querySelector(".answer-card");
      if (!card || card.hidden) return false;
      const text = card.textContent ?? "";
      return /earthquake/i.test(text) && !/Checking/i.test(text);
    },
    null,
    { timeout: 45_000 }
  );
  const marks = await waitForNamedQuakeMarks(page);
  const file = `${outDir}/after-${view.name}.jpg`;
  await page.screenshot({ path: file, type: "jpeg", quality: 76 });
  const answer = await page.evaluate(() =>
    (document.querySelector(".answer-card__text")?.textContent ?? "")
      .replace(/\s+/g, " ")
      .trim()
  );
  console.log(file, marks, answer);
  await page.close();
}

await browser.close();
