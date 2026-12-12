// Before and after shots for the live feed and picture-card fixes.
// FRAME_PHASE=before|after  FRAME_PORT=5173
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const only = process.env.FRAME_ONLY ?? "all";
const viewOnly = process.env.FRAME_VIEW ?? "all";
const outDir = "docs/live-feed-card-preview";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

const views = [
  { name: "desktop-1440x900", width: 1440, height: 900, phone: false },
  { name: "phone-390x844", width: 390, height: 844, phone: true },
];

function want(name) {
  return only === "all" || only.split(",").includes(name);
}

async function boot(page, hash = "") {
  page.on("pageerror", (err) => console.log("PAGEERROR", err.message));
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
    window.localStorage.setItem("roamingeye:theme", "dark");
  });
  await page.emulateMedia({ colorScheme: "dark" });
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
    { timeout: 90_000 }
  );
  await page.evaluate(async () => {
    document.documentElement.dataset.theme = "dark";
    await document.fonts.ready;
  });
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
}

async function shot(page, file) {
  await page.evaluate(() => {
    const active = document.activeElement;
    if (active && "blur" in active) active.blur();
    const tip = document.querySelector("#hover-tooltip");
    if (!tip) return;
    tip.classList.remove("is-visible");
    tip.setAttribute("aria-hidden", "true");
    tip.textContent = "";
  });
  await page.waitForTimeout(400);
  await page.screenshot({
    path: `${outDir}/${file}`,
    type: "jpeg",
    quality: 78,
    timeout: 120_000,
  });
  console.log("SHOT", file);
}

async function searchParis(page) {
  const input = page.locator(".search__input");
  await input.click();
  await input.fill("Paris");
  const row = page
    .locator(".search__result-name", { hasText: /^Paris$/ })
    .first();
  await row.waitFor({ state: "visible", timeout: 25_000 });
  await row.click();
  await page.waitForFunction(
    () =>
      (
        document.querySelector(".layer-selector__current")?.textContent ?? ""
      ).trim() === "Satellite photo",
    null,
    { timeout: 45_000 }
  );
  await page.waitForTimeout(6000);
  const state = await page.evaluate(() => ({
    pill: document.querySelector(".layer-selector__current")?.textContent ?? "",
    current: [...document.querySelectorAll(".view-card.is-current")].map(
      (card) => card.querySelector(".view-card__title")?.textContent ?? ""
    ),
  }));
  console.log("paris", JSON.stringify(state));
}

async function openPhoneMap(page) {
  await page.locator("#map-overlays-link").evaluate((el) => el.click());
  await page.locator(".view-card").first().waitFor({ state: "visible" });
  await page.waitForTimeout(500);
}

async function openLive(page, phone) {
  if (phone) await openPhoneMap(page);
  const summary = page.locator(".toolbar__fold--live summary");
  await summary.scrollIntoViewIfNeeded();
  if ((await summary.getAttribute("aria-expanded")) !== "true") {
    const open = await page.evaluate(
      () =>
        document.querySelector(".toolbar__fold--live")?.hasAttribute("open") ===
        true
    );
    if (!open) await summary.click();
  }
}

async function parisDock(view) {
  if (!view.phone) return;
  const page = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });
  await boot(page);
  await searchParis(page);
  const close = page.locator(".near-here__close");
  if (await close.isVisible().catch(() => false)) await close.click();
  await shot(page, `${phase}-paris-dock-${view.name}.jpg`);
  await page.close();
}

async function paris(view) {
  const page = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });
  await boot(page);
  await searchParis(page);
  const close = page.locator(".near-here__close");
  if (await close.isVisible().catch(() => false)) await close.click();
  if (view.phone) await openPhoneMap(page);
  await page.evaluate(() => {
    document
      .querySelectorAll(".near-here, #hover-tooltip")
      .forEach((el) => el.setAttribute("hidden", ""));
  });
  const state = await page.evaluate(() => ({
    pill: document.querySelector(".layer-selector__current")?.textContent ?? "",
    current: [...document.querySelectorAll(".view-card.is-current")].map(
      (card) => card.querySelector(".view-card__title")?.textContent ?? ""
    ),
  }));
  console.log("paris-shot", view.name, JSON.stringify(state));
  await shot(page, `${phase}-paris-${view.name}.jpg`);
  await page.close();
}

async function weather(view) {
  const page = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });
  await boot(page);
  await openLive(page, view.phone);
  await page.locator('[data-overlay="weather"]').click();
  await page.waitForFunction(
    () => {
      const pill = document.querySelector(".weather-card .data-delay__pill");
      return (pill?.textContent ?? "").trim().length > 4;
    },
    null,
    { timeout: 90_000 }
  );
  const text = await page
    .locator(".weather-card .data-delay__pill")
    .innerText();
  console.log("weather", view.name, text.replace(/\s+/g, " "));
  if (view.phone) {
    const close = page.locator(".toolbar__handle--close");
    if (await close.isVisible().catch(() => false)) await close.click();
  }
  await page.waitForTimeout(1500);
  await shot(page, `${phase}-weather-${view.name}.jpg`);
  await page.close();
}

async function cyclones(view) {
  const page = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });
  await boot(page, "#lat=-7.7&lon=-171.1&alt=0.62");
  await openLive(page, view.phone);
  await page.locator('[data-overlay="cyclones"]').click();
  await page.waitForFunction(
    () => {
      const pill = document.querySelector(".data-delay__pill");
      const empty = document.querySelector(".cyclones-empty");
      const marker = document.querySelector(".cyclone-marker");
      return (
        (pill && (pill.textContent ?? "").trim().length > 4) ||
        (empty && !empty.hidden) ||
        marker
      );
    },
    null,
    { timeout: 45_000 }
  );
  await page.waitForTimeout(2500);
  const text = await page.evaluate(() => ({
    pill: document.querySelector(".data-delay__pill")?.textContent ?? "",
    empty: document.querySelector(".cyclones-empty")?.textContent ?? "",
    emptyHidden: document.querySelector(".cyclones-empty")?.hidden ?? true,
    markers: document.querySelectorAll(".cyclone-marker").length,
  }));
  console.log("cyclones", view.name, JSON.stringify(text));
  if (view.phone) {
    const close = page.locator(".toolbar__handle--close");
    if (await close.isVisible().catch(() => false)) await close.click();
    await page.waitForTimeout(800);
  }
  await shot(page, `${phase}-cyclones-${view.name}.jpg`);
  await page.close();
}

async function status(view) {
  const page = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });
  await boot(page);
  if (view.phone) {
    await page.locator("#data-status-link").evaluate((el) => el.click());
  } else {
    await page.locator("#fleet-link").click();
  }
  await page.waitForFunction(
    () => {
      const row = [...document.querySelectorAll(".fleet__feeds li")].find(
        (el) => el.textContent?.includes("Tropical cyclones")
      );
      const text = row?.textContent ?? "";
      return text.includes("storm") && !text.includes("Checking");
    },
    null,
    { timeout: 60_000 }
  );
  const row = page.locator(".fleet__feeds li", {
    hasText: "Tropical cyclones",
  });
  await row.locator(".fleet__detail").evaluate((el) => {
    el.scrollIntoView({ block: "center", inline: "nearest" });
  });
  const text = await row.innerText();
  console.log("status", view.name, text.replace(/\s+/g, " ").slice(0, 240));
  await shot(page, `${phase}-status-${view.name}.jpg`);
  await page.close();
}

for (const view of views) {
  if (
    viewOnly !== "all" &&
    view.name !== viewOnly &&
    !view.name.startsWith(viewOnly)
  ) {
    continue;
  }
  if (want("paris")) {
    await paris(view);
    await parisDock(view);
  }
  if (want("cyclones")) await cyclones(view);
  if (want("status")) await status(view);
  if (want("weather")) await weather(view);
}

await browser.close();
