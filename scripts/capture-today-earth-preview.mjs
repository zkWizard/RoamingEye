import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const outDir = "/agent/repos/RoamingEye/docs/today-earth-preview";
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
  let tiles = 0;
  page.on("response", (res) => {
    if (res.url().includes("CorrectedReflectance_TrueColor") && res.ok()) {
      tiles += 1;
    }
  });
  const compact = await page.evaluate(() =>
    document.getElementById("app")?.classList.contains("mobile-compact-ui")
  );
  if (compact) {
    await page.locator("#more-button").click();
    await page.locator("#map-overlays-link").click();
  }
  await page.locator(".toolbar__fold--live summary").click();
  const toggle = page.locator('.toolbar__item[data-overlay="today-earth"]');
  await toggle.click();
  await page.waitForFunction(
    () => {
      const label = document.getElementById("today-earth-label");
      return label && !label.hidden && (label.textContent ?? "").length > 0;
    },
    null,
    { timeout: 40000 }
  );
  const started = Date.now();
  while (tiles < 2 && Date.now() - started < 25000) {
    await page.waitForTimeout(400);
  }
  await page.waitForTimeout(1800);
  await page.evaluate(() => {
    const fold = document.querySelector(".toolbar__fold--live");
    if (fold) fold.open = false;
    const toolbar = document.querySelector("#toolbar");
    if (toolbar?.classList.contains("is-collapsed") === false) {
      const compactUi = document
        .getElementById("app")
        ?.classList.contains("mobile-compact-ui");
      if (compactUi) toolbar.classList.add("is-collapsed");
    }
    const body = document.querySelector("#toolbar-body");
    if (body) body.scrollTop = 0;
  });
  await page.waitForTimeout(300);
  const label = await page.locator("#today-earth-label").textContent();
  return { tiles, label, compact };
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
  await page.screenshot({
    path: `${outDir}/before-${shot.name}.png`,
  });
  const result = await enable(page);
  await page.screenshot({
    path: `${outDir}/after-${shot.name}.png`,
  });
  console.log(shot.name, JSON.stringify({ ...result, errors }));
  await page.close();
}

await browser.close();
