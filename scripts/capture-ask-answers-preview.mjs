// Regenerate docs/ask-answers-preview.
// Usage: npm run dev, then:
//   ASK_PHASE=before node scripts/capture-ask-answers-preview.mjs
//   ASK_PHASE=after  node scripts/capture-ask-answers-preview.mjs
// ASK_URL overrides the dev server (default http://127.0.0.1:5173/).
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.ASK_PHASE === "before" ? "before" : "after";
const url = process.env.ASK_URL ?? "http://127.0.0.1:5173/";
const outDir = "docs/ask-answers-preview";
await mkdir(outDir, { recursive: true });

const questions = [
  { name: "quakes", query: "how many earthquakes today" },
  { name: "iss", query: "where is the ISS now" },
  { name: "rain", query: "is it raining in London" },
  { name: "sunset", query: "when is sunset in Tokyo" },
  { name: "fires", query: "how many fires in Australia" },
  { name: "unknown", query: "why is the ocean blue" },
];

const only = process.env.ASK_ONLY ?? "";
const views = [
  { name: "desktop-1440x900", width: 1440, height: 900 },
  { name: "phone-390x844", width: 390, height: 844 },
].filter((view) => only === "" || view.name.startsWith(only));

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

async function boot(page) {
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
  });
  await page.goto(url, { waitUntil: "domcontentloaded" });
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
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
  await page.waitForTimeout(600);
}

function cardText(page) {
  return page.evaluate(() => {
    const card = document.querySelector(".answer-card");
    if (!card || card.hasAttribute("hidden")) return "";
    return card.querySelector(".answer-card__text")?.textContent ?? "";
  });
}

async function ask(page, query) {
  const input = page.locator(".search__input");
  await input.click();
  await input.fill(query);
  await page.waitForTimeout(500);
  if (phase === "before") return;
  await input.press("Enter");
  await page.waitForFunction(
    () => {
      const card = document.querySelector(".answer-card");
      if (!card || card.hasAttribute("hidden")) return false;
      const text = card.querySelector(".answer-card__text")?.textContent ?? "";
      return !/^(Checking|Finding|Counting|Working|Reading)\b/.test(text);
    },
    null,
    { timeout: 50000 }
  );
  await page.waitForTimeout(4000);
  await input.blur();
}

for (const view of views) {
  for (const question of questions) {
    const page = await browser.newPage({
      viewport: { width: view.width, height: view.height },
      deviceScaleFactor: 1,
    });
    const file = `${outDir}/${phase}-${view.name}-${question.name}.png`;
    try {
      await boot(page);
      await ask(page, question.query);
      const text = await cardText(page);
      await page.screenshot({ path: file });
      console.log(`wrote ${file}${text ? ` :: ${text}` : ""}`);
    } catch (error) {
      await page.screenshot({ path: file }).catch(() => {});
      console.error(
        `failed ${file}: ${error instanceof Error ? error.message : error}`
      );
    }
    await page.close();
  }
}

await browser.close();
