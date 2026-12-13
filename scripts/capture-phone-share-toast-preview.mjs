// Before and after shots of Share view's "Link copied!" confirmation.
// One browser per shot. JPEGs are written from PNG so a light face survives.
//
//   PHASE=before node scripts/capture-phone-share-toast-preview.mjs
//   PHASE=after node scripts/capture-phone-share-toast-preview.mjs
import { chromium } from "@playwright/test";
import { execFile } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const phase = process.env.PHASE === "before" ? "before" : "after";
const base = process.env.PREVIEW_URL ?? "http://127.0.0.1:5173";
const outDir = "docs/phone-share-toast-preview";
await mkdir(outDir, { recursive: true });

const glArgs = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
];

const shots = [
  {
    name: "phone-share-dark-390x844",
    width: 390,
    height: 844,
    theme: "dark",
  },
  {
    name: "phone-share-light-390x844",
    width: 390,
    height: 844,
    theme: "light",
  },
  {
    name: "desk-share-dark-1440x900",
    width: 1440,
    height: 900,
    theme: "dark",
  },
  {
    name: "desk-share-light-1440x900",
    width: 1440,
    height: 900,
    theme: "light",
  },
];

async function saveJpeg(page, name) {
  const png = `/tmp/share-toast-${name}.png`;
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

async function boot(page, theme) {
  await page.addInitScript((mode) => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
    window.localStorage.setItem("roamingeye:time-hint", "done");
    window.localStorage.setItem("roamingeye:theme", mode);
  }, theme);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(new URL("/", base).href, { waitUntil: "domcontentloaded" });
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

const report = [];

for (const shot of shots) {
  const browser = await chromium.launch({ args: glArgs });
  const page = await browser.newPage({
    viewport: { width: shot.width, height: shot.height },
    deviceScaleFactor: 1,
  });
  await boot(page, shot.theme);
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
  await page.waitForTimeout(250);
  const metrics = await page.evaluate(() => {
    const visible = (el) => {
      if (!(el instanceof window.HTMLElement)) return false;
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") {
        return false;
      }
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };
    const pills = [];
    for (const el of document.querySelectorAll("body *")) {
      if (!(el instanceof window.HTMLElement)) continue;
      if (el.children.length > 0) continue;
      if (!(el.textContent ?? "").includes("Link copied!")) continue;
      if (!visible(el)) continue;
      const rect = el.getBoundingClientRect();
      pills.push({
        text: (el.textContent ?? "").trim(),
        top: Math.round(rect.top),
        left: Math.round(rect.left),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      });
    }
    const menu = document.querySelector("#more-menu");
    const search = document.querySelector(".search");
    const more = document.querySelector("#more-button");
    const toast = document.querySelector(".share-toast");
    const box = (el) => {
      if (!(el instanceof window.HTMLElement) || !visible(el)) return null;
      const rect = el.getBoundingClientRect();
      return {
        top: Math.round(rect.top),
        bottom: Math.round(rect.bottom),
        left: Math.round(rect.left),
        right: Math.round(rect.right),
      };
    };
    const toastStyle = toast ? window.getComputedStyle(toast) : null;
    return {
      menuOpen:
        menu instanceof window.HTMLElement && !menu.hidden && visible(menu),
      pills,
      search: box(search),
      more: box(more),
      toast: box(toast),
      toastColor: toastStyle?.color ?? "",
      toastBackground: toastStyle?.backgroundColor ?? "",
      theme: document.documentElement.getAttribute("data-theme"),
    };
  });
  report.push({ shot: shot.name, ...metrics });
  await saveJpeg(page, shot.name);
  await browser.close();
}

console.log(JSON.stringify(report, null, 2));
