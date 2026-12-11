// Year-hint and station Close ring.
// FRAME_PHASE=before|after  FRAME_PORT=5173
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const outDir = "docs/quake-hint-preview";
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
    try {
      window.localStorage.clear();
      window.localStorage.setItem("roamingeye:theme", "dark");
    } catch {
      /* a fresh profile is already empty */
    }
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
  await page.locator("#intro").waitFor({ state: "hidden", timeout: 15_000 });
}

async function ask(page, query, pattern) {
  const input = page.locator(".search__input");
  await input.click();
  await input.fill("");
  await input.pressSequentially(query, { delay: 15 });
  await page.waitForTimeout(500);
  await input.press("Enter");
  const answer = page.locator(".answer-card:not([hidden])");
  await answer.waitFor({ state: "visible", timeout: 90_000 });
  await page.waitForFunction(
    (needle) => {
      const card = document.querySelector(".answer-card");
      if (!card || card.hidden) return false;
      const text = card.textContent ?? "";
      return (
        new RegExp(needle, "i").test(text) && !/Finding|Checking/i.test(text)
      );
    },
    pattern,
    { timeout: 90_000 }
  );
}

async function settle(page) {
  await page.waitForTimeout(8000);
}

async function report(page, file) {
  const state = await page.evaluate(() => {
    const hint = document.getElementById("time-hint");
    const close = document.querySelector(
      ".entity-card:not([hidden]) .entity-card__close"
    );
    const hintStyle = hint ? window.getComputedStyle(hint) : null;
    const closeStyle = close ? window.getComputedStyle(close) : null;
    const track = document.querySelector(".timeline__track");
    const trackStyle = track ? window.getComputedStyle(track) : null;
    return {
      hintText: (hint?.textContent ?? "").replace(/\s+/g, " ").trim(),
      hintHidden: hint?.hidden ?? null,
      hintDisplay: hintStyle?.display ?? "",
      hintVisibility: hintStyle?.visibility ?? "",
      dock: document.getElementById("controls")?.className ?? "",
      trackDisplay: trackStyle?.display ?? "",
      answer: (document.querySelector(".answer-card")?.textContent ?? "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 180),
      closeFocused: document.activeElement === close,
      closeFocusVisible:
        close instanceof window.Element
          ? close.matches(":focus-visible")
          : false,
      closeOutline: closeStyle?.outlineStyle ?? "",
      closeOutlineColor: closeStyle?.outlineColor ?? "",
    };
  });
  console.log(file, JSON.stringify(state));
}

for (const view of views) {
  const quake = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });
  await boot(quake);
  await ask(quake, "how many earthquakes today", "earthquake");
  await settle(quake);
  const quakeFile = `${outDir}/${phase}-quake-${view.name}.jpg`;
  await quake.screenshot({ path: quakeFile, type: "jpeg", quality: 74 });
  await report(quake, quakeFile);
  await quake.close();

  const iss = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });
  await boot(iss);
  await ask(iss, "where is the ISS now", "space station");
  await iss
    .locator(".entity-card:not([hidden]) .entity-card__close")
    .waitFor({ state: "visible", timeout: 30_000 });
  await settle(iss);
  const issFile = `${outDir}/${phase}-iss-${view.name}.jpg`;
  await iss.screenshot({ path: issFile, type: "jpeg", quality: 74 });
  await report(iss, issFile);
  await iss.close();
}

await browser.close();
