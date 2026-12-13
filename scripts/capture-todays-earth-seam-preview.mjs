// Before and after shots for the Today's Earth polar wedge and the date line.
// Usage: npm run dev, then
//   FRAME_PHASE=before node scripts/capture-todays-earth-seam-preview.mjs
//   node scripts/capture-todays-earth-seam-preview.mjs
// One browser per shot. A second script on the same page wedges software WebGL.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const outDir = "docs/todays-earth-seam-preview";
await mkdir(outDir, { recursive: true });

const shots = [
  {
    name: "phone-north",
    width: 390,
    height: 844,
    hash: "#lat=84&lon=12&alt=0.8&pitch=18&hdg=0&do=layer:today-earth",
  },
  {
    name: "desk-north",
    width: 1440,
    height: 900,
    hash: "#lat=84&lon=12&alt=1.35&pitch=20&hdg=0&do=layer:today-earth",
  },
  {
    name: "phone-dateline",
    width: 390,
    height: 844,
    hash: "#lat=76&lon=180&alt=0.9&pitch=34&hdg=0&do=layer:today-earth",
  },
  {
    name: "desk-dateline",
    width: 1440,
    height: 900,
    hash: "#lat=70&lon=180&alt=1.25&pitch=36&hdg=0&do=layer:today-earth",
  },
];

async function one(shot) {
  const browser = await chromium.launch({
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  });
  const page = await browser.newPage({
    viewport: { width: shot.width, height: shot.height },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });
  page.on("pageerror", (err) =>
    console.log("pageerror", shot.name, err.message)
  );
  let tiles = 0;
  page.on("response", (res) => {
    if (res.url().includes("CorrectedReflectance_TrueColor") && res.ok()) {
      tiles += 1;
    }
  });
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
    window.localStorage.setItem("roamingeye:theme", "dark");
  });
  await page.goto(`http://127.0.0.1:${port}/${shot.hash}`, {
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
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  const started = Date.now();
  while (tiles < 12 && Date.now() - started < 40_000) {
    await page.waitForTimeout(500);
  }
  await page.waitForTimeout(18_000);
  const file = `${outDir}/${phase}-${shot.name}.jpg`;
  await page.screenshot({
    path: file,
    type: "jpeg",
    quality: 82,
    timeout: 90_000,
  });
  console.log(file, "tiles", tiles);
  await browser.close();
}

const only = new Set(
  (process.env.FRAME_ONLY ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)
);
for (const shot of shots) {
  if (only.size > 0 && !only.has(shot.name)) continue;
  await one(shot);
}
