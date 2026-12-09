// Before/after shots of a drawn close-up with the chart folded.
// FRAME_PHASE=before|after  FRAME_PORT=5174  FRAME_OUT=docs/closeup-chart-preview
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5174";
const outDir = process.env.FRAME_OUT ?? "docs/closeup-chart-preview";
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
].filter(
  (view) =>
    !process.env.FRAME_VIEW || view.name.startsWith(process.env.FRAME_VIEW)
);

async function boot(page) {
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
  });
  await page.goto(
    `http://127.0.0.1:${port}/#layer=ndvi&t=2026-11&lat=-3.40&lon=-62.00&alt=0.85`,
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
    { timeout: 90_000 }
  );
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
  await page.waitForTimeout(2500);
}

async function drawBox(page) {
  const phone = (page.viewportSize()?.width ?? 0) < 600;
  if (phone) {
    await page.locator("#more-button").click();
    await page.locator("#more-menu").waitFor({ state: "visible" });
  }
  await page.locator(".draw-button").click();
  const canvas = page.locator("#globe");
  const box = await canvas.boundingBox();
  if (!box) throw new Error("globe has no box");
  const cx = box.x + box.width * (phone ? 0.5 : 0.42);
  const cy = box.y + box.height * 0.46;
  const dx = Math.min(box.width, box.height) * (phone ? 0.18 : 0.07);
  const dy = Math.min(box.width, box.height) * (phone ? 0.1 : 0.05);
  await page.mouse.move(cx - dx, cy - dy);
  await page.mouse.down();
  await page.mouse.move(cx + dx, cy + dy, { steps: 12 });
  await page.mouse.up();
  const closeUp = page.getByRole("button", { name: "See this area close up" });
  await closeUp.waitFor({ state: "visible", timeout: 30_000 });
  await closeUp.click();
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
  await page.waitForTimeout(22_000);
  const state = await page.evaluate(() => {
    const chip = document.querySelector("#study-chip");
    const probe = document.querySelector("#probe-panel");
    const near = document.querySelector(".near-here");
    const chartChip = probe?.querySelector(".probe__photo-chip");
    const nearChip = near?.querySelector(".near-here__chip");
    const rect = (el) => {
      if (!el) return null;
      const box = el.getBoundingClientRect();
      return {
        x: Math.round(box.x),
        y: Math.round(box.y),
        w: Math.round(box.width),
        h: Math.round(box.height),
      };
    };
    return {
      detail: chip?.querySelector(".study-chip__detail")?.textContent ?? "",
      probe: probe?.className ?? "",
      chartChip: chartChip?.textContent?.trim() ?? "",
      chartBox: rect(chartChip),
      near: near?.className ?? "",
      nearHidden: near?.hasAttribute("hidden") ?? true,
      nearBox: rect(nearChip && !near?.hasAttribute("hidden") ? near : null),
    };
  });
  console.log("STATE", JSON.stringify(state));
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
  await page.screenshot({
    path: file,
    type: "jpeg",
    quality: 72,
    animations: "disabled",
    timeout: 90_000,
  });
  console.log("SHOT", file);
  await page.close();
}

await browser.close();
