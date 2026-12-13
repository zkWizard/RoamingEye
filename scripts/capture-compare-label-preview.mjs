// Before/after shots for Compare badges and the country-name split.
// One browser per shot. A later page in the same browser can stall.
//
//   FRAME_PHASE=before node scripts/capture-compare-label-preview.mjs
//   FRAME_PHASE=after FRAME_PORT=5173 node scripts/capture-compare-label-preview.mjs
import { chromium } from "@playwright/test";
import { execFile } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const only = (process.env.ONLY ?? "all")
  .split(",")
  .map((part) => part.trim())
  .filter(Boolean);
const outDir = "docs/compare-label-preview";

const shots = [
  { name: "desk-dark", width: 1440, height: 900, theme: "dark", phone: false },
  {
    name: "desk-light",
    width: 1440,
    height: 900,
    theme: "light",
    phone: false,
  },
  { name: "phone-dark", width: 390, height: 844, theme: "dark", phone: true },
  {
    name: "phone-light",
    width: 390,
    height: 844,
    theme: "light",
    phone: true,
  },
].filter(
  (shot) =>
    only.length === 0 || only.includes("all") || only.includes(shot.name)
);

await mkdir(outDir, { recursive: true });

function log(line) {
  process.stdout.write(`${line}\n`);
}

async function saveJpeg(page, file) {
  // Playwright's JPEG pass can drop a light button face. Save a PNG, then
  // write the JPEG from that file.
  const png = `/tmp/compare-label-${
    file
      .split("/")
      .pop()
      ?.replace(/\.jpg$/, "") ?? "shot"
  }.png`;
  await page.screenshot({
    path: png,
    type: "png",
    animations: "disabled",
    timeout: 20_000,
  });
  try {
    await execFileAsync("python3", [
      "-c",
      "from PIL import Image\n" +
        "Image.open(" +
        JSON.stringify(png) +
        ").convert('RGB').save(" +
        JSON.stringify(file) +
        ", quality=72, optimize=True)\n",
    ]);
  } catch {
    await execFileAsync("ffmpeg", ["-y", "-i", png, "-q:v", "4", file]);
  }
}

async function shoot(shot) {
  const browser = await chromium.launch({
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: shot.width, height: shot.height },
      colorScheme: shot.theme,
      deviceScaleFactor: 1,
    });
    await page.addInitScript((theme) => {
      try {
        window.localStorage.setItem("roamingeye:stories-welcome", "done");
        window.localStorage.setItem("roamingeye:time-hint", "done");
        window.localStorage.setItem("roamingeye:theme", theme);
      } catch {
        /* the attribute below still sets the page */
      }
    }, shot.theme);
    await page.goto(`http://127.0.0.1:${port}/`, {
      waitUntil: "domcontentloaded",
      timeout: 90_000,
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
      { timeout: 90_000 }
    );
    await page.evaluate((theme) => {
      document.documentElement.setAttribute("data-theme", theme);
      document.getElementById("time-hint")?.setAttribute("hidden", "");
    }, shot.theme);
    const skip = page.locator("#intro-skip");
    if (await skip.isVisible().catch(() => false)) await skip.click();
    if (shot.phone) {
      await page.locator("#more-button").click();
      await page.locator("#more-menu").waitFor({ state: "visible" });
    }
    await page.locator(".compare-button").click();
    await page.locator(".compare-divider.is-visible").waitFor({
      state: "visible",
      timeout: 20_000,
    });
    await page.waitForFunction(
      () =>
        (
          document.querySelector(".compare-divider__chip--live")?.textContent ??
          ""
        ).includes("Now"),
      null,
      { timeout: 20_000 }
    );
    await page.waitForTimeout(4500);
    await page.mouse.move(2, 2).catch(() => {});
    const file = `${outDir}/${phase}-${shot.name}.jpg`;
    await saveJpeg(page, file);
    log(`SHOT ${file}`);
  } finally {
    await browser.close();
  }
}

for (const shot of shots) {
  log(`start ${phase} ${shot.name}`);
  await shoot(shot);
}
