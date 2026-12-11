// Picture-card highlight and copy.
// FRAME_PHASE=before|after  FRAME_PORT=5173
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const outDir = "docs/panel-cards-preview";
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

async function boot(page) {
  await page.addInitScript(() => {
    try {
      window.localStorage.setItem("roamingeye:stories-welcome", "done");
      window.localStorage.setItem("roamingeye:theme", "dark");
    } catch {
      /* a fresh profile is already empty */
    }
  });
  await page.goto(`http://127.0.0.1:${port}/?cards=1`, {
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

async function openPanel(page, phone) {
  if (!phone) return;
  await page.locator("#more-button").click();
  await page.locator("#map-overlays-link").click();
  await page.locator("#toolbar").waitFor();
}

async function showToday(page) {
  await page.locator(".toolbar__fold--live summary").click();
  const toggle = page.locator('.toolbar__item[data-overlay="today-earth"]');
  await toggle.click();
  await page.waitForFunction(
    () =>
      (
        document.querySelector(".layer-selector__current")?.textContent ?? ""
      ).includes("Today"),
    null,
    { timeout: 20_000 }
  );
  await page.evaluate(() => {
    const fold = document.querySelector(".toolbar__fold--live");
    if (fold) fold.open = false;
    const body = document.querySelector("#toolbar-body");
    if (body) body.scrollTop = 0;
    const rail = document.querySelector(".view-cards");
    if (rail) rail.scrollLeft = 0;
  });
  await page.waitForTimeout(1200);
}

async function shot(page, file) {
  const path = `${outDir}/${file}`;
  await page.screenshot({ path, type: "jpeg", quality: 68 });
  const report = await page.evaluate(() => {
    const cards = [...document.querySelectorAll(".view-card")];
    return {
      pill: document.querySelector(".layer-selector__current")?.textContent,
      cards: cards.map((card) => {
        const blurb = card.querySelector(".view-card__blurb");
        const actions = [...card.querySelectorAll(".view-card__action")];
        const tops = new Set(
          actions.map((el) => Math.round(el.getBoundingClientRect().top))
        );
        const row = card.querySelector(".view-card__actions");
        const title = card.querySelector(".view-card__title");
        return {
          id: card.dataset.card,
          current: card.classList.contains("is-current"),
          title: title?.textContent,
          titleClip: title ? title.scrollWidth > title.clientWidth + 1 : false,
          blurb: blurb?.textContent,
          blurbClip: blurb ? blurb.scrollWidth > blurb.clientWidth + 1 : false,
          actionRows: tops.size,
          actionClip: row ? row.scrollWidth > row.clientWidth + 1 : false,
          actionClipText: actions
            .filter((el) => el.scrollWidth > el.clientWidth + 1)
            .map((el) => el.textContent),
        };
      }),
    };
  });
  console.log(file, JSON.stringify(report));
}

for (const view of views) {
  const page = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
    hasTouch: view.phone,
    isMobile: view.phone,
  });
  await boot(page);
  await openPanel(page, view.phone);
  await page.locator(".view-card").nth(7).waitFor();
  await showToday(page);
  await shot(page, `${phase}-today-${view.name}.jpg`);
  await page.locator('.view-card[data-card="smoke"] .view-card__open').click();
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    const body = document.querySelector("#toolbar-body");
    if (body) body.scrollTop = 0;
    const rail = document.querySelector(".view-cards");
    if (rail) rail.scrollLeft = 0;
  });
  await shot(page, `${phase}-theme-${view.name}.jpg`);
  await page.close();
}

await browser.close();
