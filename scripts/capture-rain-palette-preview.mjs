/**
 * Before/after shots of the rain colours and the About panel.
 *
 * Usage: node scripts/capture-rain-palette-preview.mjs before|after
 * Dev server must already be on http://127.0.0.1:5173.
 */
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.argv[2] === "after" ? "after" : "before";
const outDir = "/agent/repos/RoamingEye/docs/rain-palette-preview";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

async function boot(page, hash) {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
  });
  await page.goto(`http://127.0.0.1:5173/${hash}`, {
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
    { timeout: 45000 }
  );
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
  return errors;
}

async function waitTiles(page) {
  let tiles = 0;
  page.on("response", (res) => {
    if (res.url().includes("Precipitation") && res.ok()) tiles += 1;
  });
  const started = Date.now();
  while (tiles < 1 && Date.now() - started < 25000) {
    await page.waitForTimeout(400);
  }
  await page.waitForTimeout(1500);
}

async function openAbout(page) {
  const collapse = page.locator("#hud-collapse");
  if (await collapse.isVisible().catch(() => false)) {
    if ((await collapse.getAttribute("aria-expanded")) === "false") {
      await collapse.click();
    }
  }
  const info = page.locator("#hud-info");
  if ((await info.getAttribute("aria-expanded")) !== "true") {
    await info.click();
  }
  await page
    .locator("p.legend__caption:not(.legend__photo)")
    .waitFor({ state: "visible", timeout: 8000 });
}

async function shot(page, name) {
  const path = `${outDir}/${phase}-${name}.jpg`;
  await page.screenshot({
    path,
    type: "jpeg",
    quality: 72,
    animations: "disabled",
  });
  console.log("wrote", path);
}

const rainHash = "#layer=precip&lat=5.00&lon=20.00&alt=2.20";

for (const [name, viewport, touch] of [
  ["desktop-1440x900", { width: 1440, height: 900 }, false],
  ["phone-390x844", { width: 390, height: 844 }, true],
]) {
  const page = await browser.newPage({ viewport, hasTouch: touch });
  const errors = await boot(page, rainHash);
  await waitTiles(page);
  if (phase === "after") {
    const painted = await page
      .waitForFunction(
        () => {
          const img = document.querySelector(
            '.view-card__thumbbox[data-layer="precip"] img'
          );
          return (
            !!img &&
            img.classList.contains("is-ready") &&
            String(img.src).startsWith("blob:")
          );
        },
        null,
        { timeout: 20000 }
      )
      .then(() => true)
      .catch(() => false);
    if (!painted) {
      const state = await page.evaluate(() => {
        const img = document.querySelector(
          '.view-card__thumbbox[data-layer="precip"] img'
        );
        if (!img || !("naturalWidth" in img)) return "missing";
        return {
          src: img.src.slice(0, 120),
          ready: img.classList.contains("is-ready"),
          rain: img.dataset.rain ?? "",
          w: img.naturalWidth,
        };
      });
      console.log(name, "rain thumb not recolored", JSON.stringify(state));
    }
  }
  await openAbout(page);
  await page.waitForTimeout(800);
  const caption = await page
    .locator("p.legend__caption:not(.legend__photo)")
    .innerText();
  console.log(name, "caption:", caption.replaceAll("\n", " "));
  if (name.startsWith("phone")) {
    const boxes = await page.evaluate(() => {
      const pick = (sel) => {
        const el = document.querySelector(sel);
        if (!el || !("getBoundingClientRect" in el)) return null;
        const r = el.getBoundingClientRect();
        return {
          t: Math.round(r.top),
          h: Math.round(r.height),
          w: Math.round(r.width),
        };
      };
      return {
        title: pick(".legend__measures"),
        caption: pick(".legend__caption-block"),
        source: pick(".legend__source-note"),
        more: pick(".legend__more"),
      };
    });
    console.log(name, "boxes", JSON.stringify(boxes));
  }
  await shot(page, name);
  if (errors.length) console.log(name, "errors", errors);
  await page.close();
}

await browser.close();
