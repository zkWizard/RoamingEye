// Before/after shots of a clear drawn-region close-up.
// FRAME_PHASE=before|after  FRAME_PORT=5173
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const outDir = "docs/study-clear-preview";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

const allViews = [
  { name: "desktop-1440x900", width: 1440, height: 900 },
  { name: "phone-390x844", width: 390, height: 844 },
];
const only = process.env.FRAME_VIEW;
const views = only
  ? allViews.filter((view) => view.name.includes(only))
  : allViews;

async function boot(page) {
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
  });
  await page.goto(
    `http://127.0.0.1:${port}/#layer=ndvi&t=2026-11&lat=-3.50&lon=-78.00&alt=0.55`,
    { waitUntil: "domcontentloaded" }
  );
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
    { timeout: 60_000 }
  );
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible()) await skip.click();
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
  await page.waitForTimeout(1800);
}

async function drawBox(page) {
  const phone = page.viewportSize().width < 600;
  if (phone) {
    await page.locator("#more-button").click();
    await page.locator("#more-menu").waitFor({ state: "visible" });
  }
  await page.locator(".draw-button").click();
  const canvas = page.locator("#globe");
  const box = await canvas.boundingBox();
  if (!box) throw new Error("globe has no box");
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const dx = Math.min(box.width, box.height) * 0.22;
  const dy = Math.min(box.width, box.height) * 0.18;
  await page.mouse.move(cx - dx, cy - dy);
  await page.mouse.down();
  await page.mouse.move(cx + dx, cy + dy, { steps: 12 });
  await page.mouse.up();
  const closeUp = page.getByRole("button", { name: "See this area close up" });
  await closeUp.waitFor({ state: "visible", timeout: 20_000 });
  await closeUp.click();
  try {
    await page.waitForFunction(
      () => {
        const chip = document.querySelector("#study-chip");
        const detail =
          chip?.querySelector(".study-chip__detail")?.textContent ?? "";
        return (
          chip?.classList.contains("is-visible") === true &&
          /photo|No clear|did not load/i.test(detail) &&
          !/looking/i.test(detail)
        );
      },
      null,
      { timeout: 180_000 }
    );
  } catch (err) {
    const state = await page.evaluate(() => ({
      chip: document.querySelector("#study-chip")?.className ?? "",
      detail: document.querySelector(".study-chip__detail")?.textContent ?? "",
      probe:
        document.querySelector("#probe-panel")?.innerText?.slice(0, 400) ?? "",
    }));
    console.log("CLOSEUP STATE", JSON.stringify(state));
    throw err;
  }
  await page.waitForTimeout(3500);
  const chipText = await page.evaluate(() => {
    const chip = document.querySelector("#study-chip");
    return {
      className: chip?.className ?? "",
      detail: chip?.querySelector(".study-chip__detail")?.textContent ?? "",
      noteHidden:
        chip?.querySelector(".study-chip__note")?.hasAttribute("hidden") ??
        true,
      folded: document.querySelector("#probe-panel")?.className ?? "",
    };
  });
  console.log("CHIP", JSON.stringify(chipText));
}

for (const view of views) {
  const page = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
  });
  page.on("pageerror", (err) => console.log("PAGEERROR", err.message));
  await boot(page);
  await drawBox(page);
  const file = `${outDir}/${phase}-${view.name}.jpg`;
  await page.screenshot({ path: file, type: "jpeg", quality: 72 });
  console.log("SHOT", file);
  await page.close();
}

await browser.close();
