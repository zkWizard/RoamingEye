import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const outDir = "/agent/repos/RoamingEye/docs/today-timeline-preview";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

async function boot(page) {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
  });
  await page.goto("http://127.0.0.1:5173/", { waitUntil: "domcontentloaded" });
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
    { timeout: 45000 }
  );
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
  await page.waitForTimeout(800);
  return errors;
}

async function enable(page) {
  const compact = await page.evaluate(() =>
    document.getElementById("app")?.classList.contains("mobile-compact-ui")
  );
  if (compact) {
    await page.locator("#more-button").click();
    await page.locator("#map-overlays-link").click();
  }
  await page.locator(".toolbar__fold--live summary").click();
  await page.locator('.toolbar__item[data-overlay="today-earth"]').click();
  await page.waitForFunction(
    () => {
      const pill = document.querySelector(".layer-selector__current");
      const readout = document.querySelector(".timeline__readout");
      const day = readout?.textContent ?? "";
      return (
        pill?.textContent === "Today's Earth" &&
        day.length > 0 &&
        day !== "Loading"
      );
    },
    null,
    { timeout: 40000 }
  );
  await page.waitForTimeout(1600);
  await page.evaluate(() => {
    const fold = document.querySelector(".toolbar__fold--live");
    if (fold) fold.open = false;
    const toolbar = document.querySelector("#toolbar");
    const compactUi = document
      .getElementById("app")
      ?.classList.contains("mobile-compact-ui");
    if (toolbar && compactUi && !toolbar.classList.contains("is-collapsed")) {
      toolbar.classList.add("is-collapsed");
    }
    const body = document.querySelector("#toolbar-body");
    if (body) body.scrollTop = 0;
  });
  await page.waitForTimeout(300);
}

async function labels(page) {
  return page.evaluate(() => ({
    pill: document.querySelector(".layer-selector__current")?.textContent,
    readout: document.querySelector(".timeline__readout")?.textContent,
    status: document.querySelector("#timeline-status")?.textContent,
    track: document.querySelector(".timeline__track")
      ? window.getComputedStyle(document.querySelector(".timeline__track"))
          .display
      : "missing",
    play: document.querySelector(".timeline__play")
      ? window.getComputedStyle(document.querySelector(".timeline__play"))
          .display
      : "missing",
  }));
}

const shots = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
];

for (const shot of shots) {
  const page = await browser.newPage({
    viewport: { width: shot.width, height: shot.height },
    deviceScaleFactor: 1,
  });
  const errors = await boot(page);
  const before = await labels(page);
  await page.screenshot({ path: `${outDir}/before-${shot.name}.png` });
  await enable(page);
  const after = await labels(page);
  await page.screenshot({ path: `${outDir}/after-${shot.name}.png` });
  console.log(shot.name, JSON.stringify({ before, after, errors }));
  await page.close();
}

await browser.close();
