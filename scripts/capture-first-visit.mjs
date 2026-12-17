// First-visit frames for the Explore row.
// One browser per shot. SwiftShader wedges if a second gesture hits the canvas.
//
//   node scripts/capture-first-visit.mjs
//   ONLY=after-desk FRAME_PORT=5173 node scripts/capture-first-visit.mjs
import { chromium } from "@playwright/test";
import { execFile } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const port = process.env.FRAME_PORT ?? "5173";
const base = `http://127.0.0.1:${port}/`;
const outDir = "docs/shots/first-visit";
const prefix = process.env.PREFIX ?? "";
const only = (process.env.ONLY ?? "all")
  .split(",")
  .map((part) => part.trim())
  .filter(Boolean);

const glArgs = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
  "--disable-features=CDPScreenshotNewSurface",
];

const shots = [
  {
    name: `${prefix}before-desk`,
    width: 1440,
    height: 900,
    hide: true,
    tap: false,
  },
  {
    name: `${prefix}before-phone`,
    width: 390,
    height: 844,
    hide: true,
    tap: false,
  },
  {
    name: `${prefix}after-desk`,
    width: 1440,
    height: 900,
    hide: false,
    tap: false,
  },
  {
    name: `${prefix}after-phone`,
    width: 390,
    height: 844,
    hide: false,
    tap: false,
  },
  {
    name: `${prefix}after-desk-highlight`,
    width: 1440,
    height: 900,
    hide: false,
    tap: true,
  },
  {
    name: `${prefix}after-phone-highlight`,
    width: 390,
    height: 844,
    hide: false,
    tap: true,
  },
];

await mkdir(outDir, { recursive: true });

function wanted(name) {
  if (only.length === 0 || only.includes("all")) return true;
  return only.some((part) => name.includes(part));
}

async function saveJpeg(page, name) {
  const png = `/tmp/first-visit-${name}.png`;
  const file = `${outDir}/${name}.jpg`;
  await page.screenshot({
    path: png,
    type: "png",
    animations: "disabled",
    timeout: 30_000,
  });
  await execFileAsync("python3", [
    "-c",
    "from PIL import Image\n" +
      "Image.open(" +
      JSON.stringify(png) +
      ").convert('RGB').save(" +
      JSON.stringify(file) +
      ", quality=82, optimize=True)\n",
  ]);
  console.log("SHOT", file);
}

async function settle(page) {
  await page.waitForFunction(() => window.__APP_READY__ === true, null, {
    timeout: 45_000,
  });
  const loader = page.locator("#loader");
  await loader.waitFor({ state: "hidden", timeout: 45_000 }).catch(() => {});
  await page.waitForTimeout(8_000);
}

for (const shot of shots) {
  if (!wanted(shot.name)) continue;
  const browser = await chromium.launch({ args: glArgs });
  const page = await browser.newPage({
    viewport: { width: shot.width, height: shot.height },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });
  await page.addInitScript((hide) => {
    try {
      window.localStorage.setItem("roamingeye:theme", "dark");
      window.localStorage.removeItem("roamingeye:stories-welcome");
      window.localStorage.removeItem("roamingeye:session");
      window.localStorage.removeItem("roamingeye:look-hint");
      if (hide) window.localStorage.setItem("roamingeye:explore-hide", "done");
      else window.localStorage.removeItem("roamingeye:explore-hide");
    } catch {
      /* private mode */
    }
  }, shot.hide);
  try {
    await page.goto(base, { waitUntil: "domcontentloaded", timeout: 45_000 });
    await settle(page);
    if (!shot.hide) {
      await page
        .locator("#explore")
        .waitFor({ state: "visible", timeout: 20_000 });
      await page
        .waitForFunction(
          () => document.querySelectorAll(".explore__chip").length >= 3,
          null,
          { timeout: 20_000 }
        )
        .catch(() => {});
    }
    if (shot.tap) {
      const live = page
        .locator(".explore__chip")
        .filter({ hasNotText: "Sunrise" });
      const chip =
        (await live.count()) > 0
          ? live.first()
          : page.locator(".explore__chip").first();
      await chip.click({ timeout: 15_000 });
      await page.waitForTimeout(16_000);
    }
    const note = await page.evaluate(() => {
      const row = document.querySelector("#explore");
      const chips = [...document.querySelectorAll(".explore__chip")].map(
        (button) => button.textContent?.trim() ?? ""
      );
      const line = document.querySelector(".explore__line");
      return {
        chips,
        line: line && !line.hidden ? line.textContent?.trim() : "",
        row: row ? !row.hidden : false,
        intro: document.querySelector("#intro")?.hidden === false,
      };
    });
    console.log("NOTE", shot.name, JSON.stringify(note));
    await saveJpeg(page, shot.name);
  } finally {
    await browser.close();
  }
}
