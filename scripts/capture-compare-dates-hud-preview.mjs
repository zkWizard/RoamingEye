// Before/after shots for Compare's opening dates and the top-left stack.
// FRAME_PHASE=before|after  FRAME_PORT=5173
// FRAME_VIEW=1440|1280|phone|all  FRAME_SCENE=compare|paris|closeup|all
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const viewFilter = process.env.FRAME_VIEW ?? "all";
const sceneFilter = process.env.FRAME_SCENE ?? "all";
const outDir = "docs/compare-dates-hud-preview";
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
  { name: "desktop-1280x800", width: 1280, height: 800 },
  { name: "phone-390x844", width: 390, height: 844 },
].filter((view) => viewFilter === "all" || view.name.includes(viewFilter));

const scenes = ["compare", "paris", "closeup"].filter(
  (scene) => sceneFilter === "all" || scene === sceneFilter
);

function log(line) {
  process.stdout.write(`${line}\n`);
}

async function boot(page, hash) {
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
  });
  await page.goto(`http://127.0.0.1:${port}/${hash}`, {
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
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
  await page.waitForTimeout(1200);
}

async function tick(page, ms) {
  const slice = 4000;
  for (let left = ms; left > 0; left -= slice) {
    await page.waitForTimeout(Math.min(slice, left));
    await page.evaluate(() => document.visibilityState);
  }
}

async function openCompare(page) {
  const phone = page.viewportSize().width < 600;
  if (phone) {
    await page.locator("#more-button").click();
    await page.locator("#more-menu").waitFor({ state: "visible" });
  }
  await page.locator(".compare-button").click();
  await page.locator(".compare-divider.is-visible").waitFor({
    state: "visible",
    timeout: 15_000,
  });
  // The earlier month is its own picture. Wait until that request finishes
  // so the split is not still the single month that was already on screen.
  await page
    .waitForResponse(
      (res) => {
        try {
          const parsed = new URL(res.url());
          return (
            parsed.hostname === "gibs.earthdata.nasa.gov" &&
            parsed.pathname.includes("GetMap") &&
            res.ok()
          );
        } catch {
          return false;
        }
      },
      { timeout: 40_000 }
    )
    .catch(() => {});
  await tick(page, 2500);
}

async function searchParis(page) {
  const input = page.locator(".search__input");
  await input.click();
  await input.fill("Paris");
  const row = page
    .locator(".search__result-name", { hasText: /^Paris$/ })
    .first();
  await row.waitFor({ state: "visible", timeout: 20_000 });
  await row.click();
  await page
    .locator(".near-here")
    .waitFor({ state: "visible", timeout: 25_000 });
  await tick(page, 28_000);
}

async function drawCloseup(page) {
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
  await tick(page, 4000);
}

async function showPlacePill(page) {
  const brand = await page.locator(".brand").boundingBox();
  if (!brand) throw new Error("brand has no box");
  // Rest the pointer on the wordmark. The overlay does not take the hit, so
  // the globe names that spot. A wide phone search sits under the word, so
  // aim at the word itself and let the pill find a clear row.
  await page.mouse.move(
    brand.x + brand.width * 0.45,
    brand.y + brand.height * 0.55
  );
  await page.waitForTimeout(350);
  const tipOpen = () =>
    page.evaluate(
      () =>
        document
          .querySelector("#hover-tooltip")
          ?.classList.contains("is-visible") === true
    );
  let shown = await tipOpen();
  if (!shown) {
    // The wordmark takes the hit on a phone, and a close-up chip covers
    // part of the photo. Walk a few open spots until the canvas answers.
    const spots = [
      [180, 450],
      [70, 320],
      [40, 220],
      [28, 110],
    ];
    for (const [x, y] of spots) {
      const hit = await page.evaluate(
        ([px, py]) => {
          const el = document.elementFromPoint(px, py);
          return el ? `${el.id || el.tagName}.${el.className || ""}` : "none";
        },
        [x, y]
      );
      log(`HOVER ${x},${y} ${hit}`);
      await page.mouse.move(x, y);
      await page.waitForTimeout(250);
      shown = await tipOpen();
      if (shown) break;
    }
  }
  // A busy picture can drop the readout before the shot. Aim once more
  // at the open photo, then wait for two paints so the plate is in the file.
  if (!(await tipOpen())) {
    await page.mouse.move(180, 450);
    await page.waitForTimeout(300);
  }
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        window.requestAnimationFrame(() =>
          window.requestAnimationFrame(() => resolve(undefined))
        );
      })
  );
  await page.waitForTimeout(400);
  const layout = await page.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      if (
        style.display === "none" ||
        style.visibility === "hidden" ||
        r.width < 2
      ) {
        return null;
      }
      return {
        t: el.textContent?.replace(/\s+/g, " ").trim().slice(0, 80) ?? "",
        x: Math.round(r.left),
        y: Math.round(r.top),
        r: Math.round(r.right),
        b: Math.round(r.bottom),
      };
    };
    return {
      brand: box(".brand"),
      tip: box("#hover-tooltip.is-visible"),
      tipOpacity: window.getComputedStyle(
        document.querySelector("#hover-tooltip")
      ).opacity,
      near: box(".near-here"),
      chart: box(".probe.is-photo-chip .probe__photo-chip"),
      study: box("#study-chip.is-visible"),
      search: box(".search"),
    };
  });
  log(`LAYOUT ${JSON.stringify(layout)}`);
}

for (const view of views) {
  for (const scene of scenes) {
    const page = await browser.newPage({
      viewport: { width: view.width, height: view.height },
      deviceScaleFactor: 1,
    });
    page.on("pageerror", (err) => log(`PAGEERROR ${err.message}`));
    page.on("crash", () => log("PAGECRASH"));
    const hash =
      scene === "closeup"
        ? "#layer=ndvi&t=2026-11&lat=-0.53&lon=-68.89&alt=0.55"
        : "#layer=ndvi";
    try {
      await boot(page, hash);
      if (scene === "compare") await openCompare(page);
      if (scene === "paris") await searchParis(page);
      if (scene === "closeup") await drawCloseup(page);
      if (scene !== "compare") await showPlacePill(page);
      if (scene === "compare") {
        const chips = await page.evaluate(() =>
          [...document.querySelectorAll(".compare-divider__chip")].map((el) =>
            (el.textContent ?? "").replace(/\s+/g, " ").trim()
          )
        );
        log(`CHIPS ${view.name} ${chips.join(" | ")}`);
      }
      const file = `${outDir}/${phase}-${scene}-${view.name}.jpg`;
      await page.screenshot({ path: file, type: "jpeg", quality: 72 });
      log(`SHOT ${file}`);
    } catch (err) {
      log(
        `FAIL ${view.name} ${scene} ${err instanceof Error ? err.message : err}`
      );
    }
    await page.close().catch(() => {});
  }
}

await browser.close();
