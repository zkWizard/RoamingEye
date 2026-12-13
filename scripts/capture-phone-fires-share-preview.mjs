// Before and after shots for the phone fires dock and Share view.
// One browser per shot. JPEGs are written from PNG so a light face survives.
//
//   PHASE=before node scripts/capture-phone-fires-share-preview.mjs
//   PHASE=after node scripts/capture-phone-fires-share-preview.mjs
import { chromium } from "@playwright/test";
import { execFile } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const phase = process.env.PHASE === "before" ? "before" : "after";
const base = process.env.PREVIEW_URL ?? "http://127.0.0.1:5173";
const outDir = "docs/phone-fires-share-preview";
await mkdir(outDir, { recursive: true });

const glArgs = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
];

const shots = [
  {
    name: "phone-fires-dark-390x844",
    width: 390,
    height: 844,
    theme: "dark",
    kind: "fires",
  },
  {
    name: "phone-fires-light-390x844",
    width: 390,
    height: 844,
    theme: "light",
    kind: "fires",
  },
  {
    name: "phone-share-dark-390x844",
    width: 390,
    height: 844,
    theme: "dark",
    kind: "share",
  },
  {
    name: "phone-share-light-390x844",
    width: 390,
    height: 844,
    theme: "light",
    kind: "share",
  },
  {
    name: "desk-share-dark-1440x900",
    width: 1440,
    height: 900,
    theme: "dark",
    kind: "share",
  },
  {
    name: "desk-share-light-1440x900",
    width: 1440,
    height: 900,
    theme: "light",
    kind: "share",
  },
];

async function saveJpeg(page, name) {
  const png = `/tmp/fires-share-${name}.png`;
  const file = `${outDir}/${phase}-${name}.jpg`;
  await page.screenshot({
    path: png,
    type: "png",
    animations: "disabled",
    timeout: 20000,
  });
  await execFileAsync("python3", [
    "-c",
    "from PIL import Image\n" +
      "Image.open(" +
      JSON.stringify(png) +
      ").convert('RGB').save(" +
      JSON.stringify(file) +
      ", quality=72, optimize=True)\n",
  ]);
  console.log("SHOT", file);
}

async function boot(page, theme, hash) {
  await page.addInitScript((mode) => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
    window.localStorage.setItem("roamingeye:time-hint", "done");
    window.localStorage.setItem("roamingeye:theme", mode);
  }, theme);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(new URL(hash, base).href, { waitUntil: "domcontentloaded" });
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
    { timeout: 60000 }
  );
  await page.evaluate((mode) => {
    document.documentElement.setAttribute("data-theme", mode);
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  }, theme);
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page
    .waitForFunction(() => document.fonts.status === "loaded", null, {
      timeout: 4000,
    })
    .catch(() => {});
}

for (const shot of shots) {
  const browser = await chromium.launch({ args: glArgs });
  const page = await browser.newPage({
    viewport: { width: shot.width, height: shot.height },
    deviceScaleFactor: 1,
  });
  const hash =
    shot.kind === "fires"
      ? "/#lat=2&lon=22&alt=2.05&pitch=18&hdg=0&do=layer:fires"
      : "/";
  await boot(page, shot.theme, hash);
  if (shot.kind === "fires") {
    await page.waitForFunction(
      () =>
        (document.querySelector(".legend__photo")?.textContent ?? "").includes(
          "easy to see"
        ),
      null,
      { timeout: 20000 }
    );
    await page.waitForTimeout(1500);
  } else {
    if (shot.width < 500) await page.locator("#more-button").click();
    const button = page.locator(".share-button");
    await button.waitFor({ state: "visible", timeout: 20000 });
    await button.click();
    await page.waitForFunction(
      () => {
        const label =
          document.querySelector(".share-button__label")?.textContent ?? "";
        const toast = document.querySelector(".share-toast");
        const toastOn =
          !!toast &&
          !toast.hidden &&
          (toast.textContent ?? "").includes("copied");
        return label.includes("copied") || toastOn;
      },
      null,
      { timeout: 8000 }
    );
    await page.waitForTimeout(200);
  }
  await saveJpeg(page, shot.name);
  await browser.close();
}
