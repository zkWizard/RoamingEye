// Phone globe placement after Stop, and on a later visit.
// FRAME_PHASE=before|after  FRAME_PORT=5173
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const outDir = "docs/phone-globe-center-preview";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

async function boot(page, { welcome }) {
  if (!welcome) {
    await page.addInitScript(() => {
      window.localStorage.setItem("roamingeye:stories-welcome", "done");
    });
  }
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
    { timeout: 60_000 }
  );
  if (welcome) {
    await page.locator("#intro-skip").click();
    await page.waitForFunction(
      () => document.getElementById("intro")?.hidden === true
    );
  }
  await page.waitForFunction(() => {
    const controls = document.getElementById("controls");
    const source = document.getElementById("provenance");
    const bar = document.querySelector(".legend__bar");
    return (
      !!controls &&
      !controls.classList.contains("is-collapsed") &&
      !!bar &&
      bar.getBoundingClientRect().width > 20 &&
      (source?.textContent ?? "").includes("NASA Terra satellite")
    );
  });
  // Credits wrap after the first paint and move the buttons. Wait until
  // the dock height settles before the shot.
  let last = -1;
  for (let i = 0; i < 8; i += 1) {
    await page.waitForTimeout(250);
    const height = await page.evaluate(() =>
      Math.round(
        document.querySelector(".overlay--bottom")?.getBoundingClientRect()
          .height ?? 0
      )
    );
    if (height === last && height > 0) break;
    last = height;
  }
  await page.waitForTimeout(1200);
}

function measure(page) {
  return page.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        top: Math.round(r.top),
        right: Math.round(r.right),
        bottom: Math.round(r.bottom),
        left: Math.round(r.left),
      };
    };
    return {
      search: box(".search"),
      dock: box(".overlay--bottom"),
      north: box(".tilt-dock__compass"),
      tilt: box(".tilt-dock__3d"),
      orbit: box(".tilt-dock__orbit"),
      legend: box(".legend__bar"),
      source: document.getElementById("provenance")?.textContent ?? "",
      collapsed: document
        .getElementById("controls")
        ?.classList.contains("is-collapsed"),
      pitch: window.__VIEW_PITCH__ ?? null,
    };
  });
}

const shots = [
  { name: "stop", welcome: true },
  { name: "return", welcome: false },
];

for (const shot of shots) {
  // A fresh profile for each shot. The later visit is only "welcome
  // already closed", not the camera left behind by the Stop shot.
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  await boot(page, shot);
  const layout = await measure(page);
  console.log(phase, shot.name, JSON.stringify(layout));
  await page.screenshot({
    path: `${outDir}/${phase}-phone-390x844-${shot.name}.jpg`,
    type: "jpeg",
    quality: 80,
  });
  await context.close();
}

await browser.close();
