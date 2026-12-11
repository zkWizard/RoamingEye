// Before and after shots for Plates, Volcanoes, and Time zones.
// FRAME_PHASE=before|after  FRAME_PORT=5173
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "after" ? "after" : "before";
const port = process.env.FRAME_PORT ?? "5173";
const outDir = "docs/map-details-preview";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

const VIEWS = [
  {
    name: "plates",
    overlays: ["plates"],
    // Pacific rim: dark ocean and bright land in one frame.
    hash: "#lat=18&lon=155&alt=2.4",
  },
  {
    name: "volcanoes",
    overlays: ["volcanoes"],
    // Mount Fuji, close enough that one marker is the tap target.
    hash: "#lat=35.36&lon=138.73&alt=0.55",
    card: true,
  },
  {
    name: "timezones",
    overlays: ["timezones"],
    // Europe and Africa: many hour bands, and the right-hand panel.
    hash: "#lat=20&lon=15&alt=2.6",
  },
];

const FRAMES = [
  { name: "desktop-1440x900", width: 1440, height: 900 },
  { name: "phone-390x844", width: 390, height: 844 },
];

async function boot(page, overlays, hash) {
  await page.addInitScript((ids) => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
    window.localStorage.setItem(
      "roamingeye:session",
      JSON.stringify({ overlays: ["hd", "atmosphere", ...ids] })
    );
  }, overlays);
  await page.goto(`http://127.0.0.1:${port}/${hash}`, {
    waitUntil: "domcontentloaded",
  });
  await page.waitForFunction(
    () => {
      const loader = document.querySelector("#loader");
      return (
        window.__APP_READY__ === true &&
        !!loader &&
        loader.classList.contains("is-hidden")
      );
    },
    null,
    { timeout: 60_000 }
  );
  const id = overlays[0];
  await page.waitForFunction(
    (overlayId) => {
      const button = document.querySelector(`[data-overlay="${overlayId}"]`);
      return button?.getAttribute("aria-pressed") === "true";
    },
    id,
    { timeout: 20_000 }
  );
  // Imagery and the overlay geometry both stream in after the curtain.
  await page.waitForTimeout(4000);
}

async function openVolcanoCard(page) {
  const canvas = page.locator("canvas").first();
  const box = await canvas.boundingBox();
  if (!box) throw new Error("no canvas");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.click(x, y);
  const card = page.locator(".entity-card:not([hidden])");
  try {
    await card.waitFor({ state: "visible", timeout: 4000 });
  } catch {
    // A miss lands on a neighbour a few pixels off the aim.
    for (const [dx, dy] of [
      [12, 0],
      [-12, 0],
      [0, 14],
      [0, -14],
      [24, 18],
      [-20, 16],
    ]) {
      await page.mouse.click(x + dx, y + dy);
      if (await card.isVisible().catch(() => false)) break;
    }
  }
  await card.waitFor({ state: "visible", timeout: 8000 });
  await page.waitForTimeout(400);
}

for (const frame of FRAMES) {
  for (const view of VIEWS) {
    const page = await browser.newPage({
      viewport: { width: frame.width, height: frame.height },
      deviceScaleFactor: frame.width < 500 ? 2 : 1,
      colorScheme: "dark",
      hasTouch: frame.width < 500,
      isMobile: frame.width < 500,
    });
    await boot(page, view.overlays, view.hash);
    if (view.card) await openVolcanoCard(page);
    const file = `${outDir}/${phase}-${view.name}-${frame.name}.jpg`;
    await page.screenshot({ path: file, type: "jpeg", quality: 72 });
    console.log("wrote", file);
    await page.close();
  }
}

await browser.close();
