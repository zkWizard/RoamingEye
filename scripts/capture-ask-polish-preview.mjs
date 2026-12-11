// Ask box polish shots.
// FRAME_PHASE=before|after  FRAME_PORT=5173
// Writes docs/ask-polish-preview/.
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const outDir = "docs/ask-polish-preview";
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

function measureScript() {
  const box = (el) => {
    if (!(el instanceof window.HTMLElement)) return null;
    const style = window.getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    return {
      x: Math.round(rect.x),
      y: Math.round(rect.y),
      w: Math.round(rect.width),
      h: Math.round(rect.height),
      hidden:
        el.hidden || style.display === "none" || style.visibility === "hidden",
    };
  };
  const hit = (a, b) => {
    if (!a || !b || a.hidden || b.hidden) return 0;
    const x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    const y = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    return x > 1 && y > 1 ? Math.round(x * y) : 0;
  };
  const brand = box(document.querySelector(".brand"));
  const search = box(document.querySelector(".search"));
  const popup = box(document.querySelector(".search__popup"));
  const field = box(document.querySelector(".search__field"));
  const toolbar = box(document.querySelector(".toolbar"));
  const actions = box(document.querySelector(".actions"));
  const answer = box(document.querySelector(".answer-card"));
  const chips = [...document.querySelectorAll(".search__chip")].map((chip) => {
    const rect = chip.getBoundingClientRect();
    const style = window.getComputedStyle(chip);
    return {
      text: chip.textContent ?? "",
      w: Math.round(rect.width),
      h: Math.round(rect.height),
      lines: Math.round(rect.height / parseFloat(style.lineHeight || "16")),
    };
  });
  const rows = [...document.querySelectorAll(".search__result")].map((row) => {
    const rect = row.getBoundingClientRect();
    const name = row.querySelector(".search__result-name");
    return {
      name: name?.textContent ?? "",
      h: Math.round(rect.height),
      y: Math.round(rect.y),
      clipped: name ? name.scrollWidth > name.clientWidth + 1 : false,
    };
  });
  const close = document.querySelector(".answer-card__close");
  const closeStyle = close ? window.getComputedStyle(close) : null;
  return {
    brand,
    search,
    popup,
    field,
    toolbar,
    actions,
    answer,
    overlapBrand: hit(popup, brand) || hit(answer, brand),
    overlapToolbar: hit(popup, toolbar) || hit(answer, toolbar),
    overlapActions: hit(popup, actions),
    chips,
    chipCount: chips.length,
    rowCount: rows.length,
    rows: rows.slice(0, 16),
    groups: [...document.querySelectorAll(".search__group")].map(
      (el) => el.textContent
    ),
    hint: document.querySelector(".search__hint")?.textContent ?? "",
    answerText: document.querySelector(".answer-card__text")?.textContent ?? "",
    answerSource:
      document.querySelector(".answer-card__source")?.textContent ?? "",
    examples: [...document.querySelectorAll(".answer-card__example")].map(
      (el) => ({
        text: el.textContent ?? "",
        h: Math.round(el.getBoundingClientRect().height),
      })
    ),
    close: close
      ? {
          ...box(close),
          outline: closeStyle.outlineStyle,
          outlineWidth: closeStyle.outlineWidth,
        }
      : null,
    focus: document.activeElement?.className ?? "",
  };
}

async function boot(page) {
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
    window.localStorage.setItem("roamingeye:theme", "dark");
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
    { timeout: 60000 }
  );
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
  await page.waitForTimeout(600);
}

async function shot(page, name, notes) {
  const path = `${outDir}/${phase}-${name}.jpg`;
  await page.screenshot({ path, type: "jpeg", quality: 72 });
  const measure = await page.evaluate(measureScript);
  notes[name] = measure;
  console.log(`wrote ${path}`);
}

const notes = {};

for (const view of views) {
  const page = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
  });
  await boot(page);
  const input = page.locator(".search__input");
  await input.click();
  await page
    .locator(".search__group")
    .first()
    .waitFor({ state: "visible", timeout: 15000 });
  await page.waitForTimeout(250);
  await shot(page, `suggestions-${view.name}`, notes);

  await input.press("ArrowDown");
  await page.waitForTimeout(150);
  await shot(page, `suggestions-key-${view.name}`, notes);

  await input.fill("Tokyo");
  await page
    .locator(".search__result-name", { hasText: "Tokyo" })
    .first()
    .waitFor({ state: "visible", timeout: 15000 });
  await page.waitForTimeout(200);
  await shot(page, `tokyo-${view.name}`, notes);

  await input.fill("how many earthquakes today");
  await page
    .locator(".search__result-name", { hasText: /earthquake/i })
    .first()
    .waitFor({ state: "visible", timeout: 15000 });
  await page.waitForTimeout(200);
  await shot(page, `quake-query-${view.name}`, notes);
  await input.press("Enter");
  await page.locator(".answer-card__text").waitFor({ state: "visible" });
  await page.waitForFunction(
    () => {
      const text =
        document.querySelector(".answer-card__text")?.textContent ?? "";
      return (
        /earthquake/i.test(text) && !/working|checking|looking/i.test(text)
      );
    },
    null,
    { timeout: 20000 }
  );
  await page.waitForTimeout(400);
  await shot(page, `quake-answer-${view.name}`, notes);

  await input.fill("make the ocean glow");
  await page
    .locator(".search__hint")
    .waitFor({ state: "visible", timeout: 8000 });
  await page.waitForTimeout(200);
  await shot(page, `unknown-${view.name}`, notes);

  await page.close();

  const fresh = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
  });
  await boot(fresh);
  const freshInput = fresh.locator(".search__input");
  await freshInput.click();
  await freshInput.fill("why is the ocean blue");
  const unknownRow = fresh
    .locator(".search__result-name", { hasText: "Try one of these" })
    .first();
  await unknownRow.waitFor({ state: "visible", timeout: 8000 });
  await unknownRow.click();
  await fresh.locator(".answer-card__example").first().waitFor({
    state: "visible",
    timeout: 8000,
  });
  await fresh.waitForTimeout(250);
  await shot(fresh, `unknown-card-${view.name}`, notes);
  await fresh.close();
}

await writeFile(
  `${outDir}/${phase}-layout.json`,
  JSON.stringify(notes, null, 2)
);
await browser.close();
