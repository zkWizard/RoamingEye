// Before and after shots of Draw region and the history chart.
// Usage: npm run dev, then
//   FRAME_PHASE=before node scripts/capture-draw-history-preview.mjs
// FRAME_PHASE defaults to after. FRAME_PORT defaults to 5173.
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const outDir = "docs/draw-history-preview";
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

const HASH = "#layer=ndvi&t=2026-11&lat=-3.40&lon=-62.00&alt=0.85";

async function boot(page, tag) {
  await page.addInitScript(() => {
    try {
      window.localStorage.setItem("roamingeye:stories-welcome", "done");
      window.localStorage.setItem("roamingeye:theme", "dark");
    } catch {
      /* a fresh profile is already empty */
    }
  });
  // A repeat visit to the same URL does not reload, so the previous chart stays.
  await page.goto(`http://127.0.0.1:${port}/?shot=${phase}-${tag}${HASH}`, {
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
    { timeout: 90000 }
  );
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
    document.documentElement.dataset.theme = "dark";
  });
  await page.waitForTimeout(2200);
}

async function armDraw(page) {
  const phone = (page.viewportSize()?.width ?? 0) < 600;
  if (phone) {
    await page.locator("#more-button").click();
    await page.locator("#more-menu").waitFor({ state: "visible" });
  }
  await page.locator(".draw-button").click();
  await page.waitForFunction(
    () => {
      const pressed =
        document.querySelector(".draw-button")?.getAttribute("aria-pressed") ===
        "true";
      if (!pressed) return false;
      const banner = document.querySelector(".draw-banner");
      const bannerOn =
        !!banner &&
        banner.hidden !== true &&
        (banner.textContent ?? "").trim().length > 0;
      const status =
        document.querySelector("#timeline-status")?.textContent ?? "";
      return bannerOn || /drag|box|finger|enter|corner/i.test(status);
    },
    null,
    { timeout: 15000 }
  );
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
}

async function dragBox(page) {
  const canvas = page.locator("#globe");
  const box = await canvas.boundingBox();
  if (!box) throw new Error("globe has no box");
  const phone = (page.viewportSize()?.width ?? 0) < 600;
  const cx = box.x + box.width * (phone ? 0.55 : 0.42);
  const cy = box.y + box.height * 0.48;
  const dx = Math.min(box.width, box.height) * (phone ? 0.16 : 0.08);
  const dy = Math.min(box.width, box.height) * (phone ? 0.1 : 0.06);
  await page.mouse.move(cx - dx, cy - dy);
  await page.mouse.down();
  await page.mouse.move(cx + dx, cy + dy, { steps: 10 });
  await page.mouse.up();
  await page.locator("#probe-panel.is-open, .probe.is-open").waitFor({
    state: "visible",
    timeout: 20000,
  });
  await page
    .waitForFunction(
      () => {
        const text =
          document.querySelector(".probe__status")?.textContent ?? "";
        return /Sampling|Checking|month|No data|min /i.test(text);
      },
      null,
      { timeout: 20000 }
    )
    .catch(() => {});
  await page.waitForTimeout(6000);
  if (phase === "after") await revealTip(page);
}

async function samplePoint(page) {
  const canvas = page.locator("#globe");
  const box = await canvas.boundingBox();
  if (!box) throw new Error("globe has no box");
  const phone = (page.viewportSize()?.width ?? 0) < 600;
  const x = box.x + box.width * (phone ? 0.62 : 0.48);
  const y = box.y + box.height * 0.46;
  await page.mouse.click(x, y);
  await page.locator(".probe.is-open").waitFor({
    state: "visible",
    timeout: 20000,
  });
  await page.waitForTimeout(5000);
  if (phase === "after") await revealTip(page);
}

async function revealTip(page) {
  const chart = page.locator(".probe__chart");
  const chartBox = await chart.boundingBox();
  if (!chartBox) return;
  const tip = page.locator(".probe__tip");
  for (let i = 6; i <= 40; i += 2) {
    await page.mouse.move(
      chartBox.x + chartBox.width * (i / 100),
      chartBox.y + chartBox.height * 0.45
    );
    await page.waitForTimeout(40);
    const text = ((await tip.textContent().catch(() => "")) ?? "").trim();
    const shown = await tip.isVisible().catch(() => false);
    if (shown && text && !/no reading/i.test(text)) return;
  }
}

async function measure(page) {
  return page.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden")
        return null;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return null;
      return {
        x: Math.round(r.x),
        y: Math.round(r.y),
        w: Math.round(r.width),
        h: Math.round(r.height),
        bottom: Math.round(r.bottom),
        right: Math.round(r.right),
      };
    };
    return {
      viewport: { w: window.innerWidth, h: window.innerHeight },
      banner: box(".draw-banner"),
      bannerText:
        document.querySelector(".draw-banner")?.textContent?.trim() ?? "",
      status:
        document.querySelector("#timeline-status")?.textContent?.trim() ?? "",
      probe: box(".probe.is-open"),
      close: box(".probe__close"),
      closeText:
        document.querySelector(".probe__close")?.textContent?.trim() ?? "",
      chartStatus:
        document.querySelector(".probe__status")?.textContent?.trim() ?? "",
      title: document.querySelector(".probe__title")?.textContent?.trim() ?? "",
      subtitle:
        document.querySelector(".probe__subtitle")?.textContent?.trim() ?? "",
      segments: [...document.querySelectorAll(".probe__segment")]
        .filter((el) => !el.hidden)
        .map((el) => el.textContent?.trim() ?? ""),
      tip: document.querySelector(".probe__tip")?.textContent?.trim() ?? "",
      dock: box(".controls"),
      tilt: box(".tilt-dock"),
      brand: box(".brand"),
      search: box(".search"),
      actions: box(".actions"),
    };
  });
}

const notes = {};

for (const view of views) {
  const page = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });

  await boot(page, "draw");
  await armDraw(page);
  notes[`${view.name}-draw`] = await measure(page);
  await page.screenshot({
    path: `${outDir}/${phase}-${view.name}-draw.png`,
  });

  await dragBox(page);
  notes[`${view.name}-region`] = await measure(page);
  await page.screenshot({
    path: `${outDir}/${phase}-${view.name}-region-chart.png`,
  });

  await boot(page, "point");
  await samplePoint(page);
  notes[`${view.name}-point`] = await measure(page);
  await page.screenshot({
    path: `${outDir}/${phase}-${view.name}-point-chart.png`,
  });

  await page.close();
}

await writeFile(
  `${outDir}/${phase}-measure.json`,
  JSON.stringify(notes, null, 2)
);
await browser.close();
console.log(`wrote ${phase} shots to ${outDir}`);
