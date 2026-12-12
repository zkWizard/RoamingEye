// Stories picker and narration card.
// FRAME_PHASE=before|after  FRAME_PORT=5173
// Writes docs/stories-warm-preview/.
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const outDir = "docs/stories-warm-preview";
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

function layoutScript() {
  const box = (el) => {
    if (!(el instanceof window.HTMLElement)) return null;
    const style = window.getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    const hidden =
      el.hidden ||
      style.display === "none" ||
      style.visibility === "hidden" ||
      Number(style.opacity) === 0;
    return {
      x: Math.round(rect.x),
      y: Math.round(rect.y),
      w: Math.round(rect.width),
      h: Math.round(rect.height),
      hidden,
    };
  };
  const hit = (a, b) => {
    if (!a || !b || a.hidden || b.hidden || a.w < 2 || b.w < 2) return 0;
    const x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    const y = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    return x > 2 && y > 2 ? Math.round(x * y) : 0;
  };
  const cardEl = document.querySelector(".stories__card");
  const brand = box(document.querySelector(".brand"));
  const card = box(cardEl);
  const dock = box(document.querySelector(".overlay--bottom"));
  const search = box(document.querySelector(".search"));
  const tilt = box(document.querySelector(".tilt-dock"));
  const corner = box(document.querySelector("#corner-stack"));
  const buttons = [...document.querySelectorAll(".stories__card button")].map(
    (button) => {
      const rect = button.getBoundingClientRect();
      const style = window.getComputedStyle(button);
      return {
        title:
          button.getAttribute("title") ||
          button.getAttribute("aria-label") ||
          "",
        label: button.querySelector(".stories__label")?.textContent ?? "",
        w: Math.round(rect.width),
        h: Math.round(rect.height),
        outline: style.outlineStyle,
        hidden:
          button.hidden ||
          style.display === "none" ||
          style.visibility === "hidden",
      };
    }
  );
  const storyButtons = [...document.querySelectorAll(".toolbar__story")].map(
    (button) => {
      const rect = button.getBoundingClientRect();
      return {
        title: button.querySelector(".toolbar__story-title")?.textContent ?? "",
        h: Math.round(rect.height),
      };
    }
  );
  return {
    theme: document.documentElement.dataset.theme ?? "",
    cinema: document.documentElement.dataset.tourCinema ?? "",
    eyebrow: document.querySelector(".stories__eyebrow")?.textContent ?? "",
    count: document.querySelector(".stories__count")?.textContent ?? "",
    title: document.querySelector(".stories__title")?.textContent ?? "",
    caption: document.querySelector(".stories__caption")?.textContent ?? "",
    strip:
      document.querySelector(".stories__expand-caption")?.textContent ?? "",
    brand,
    card,
    dock,
    search,
    tilt,
    corner,
    overlapBrand: hit(card, brand),
    overlapDock: hit(card, dock),
    overlapSearch: hit(card, search),
    overlapTilt: hit(card, tilt),
    overlapCorner: hit(card, corner),
    buttons,
    storyButtons,
  };
}

async function boot(page, hash = "") {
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
    { timeout: 90000 }
  );
  await page.evaluate(() => document.fonts.ready);
  const intro = page.locator("#intro-skip");
  if (await intro.isVisible().catch(() => false)) await intro.click();
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
}

async function pauseTour(page) {
  await page.waitForFunction(
    () => {
      if (document.querySelector('button[title="Resume the tour"]'))
        return true;
      const pause = document.querySelector('button[title="Pause the tour"]');
      const caption = document.querySelector(".stories__caption");
      const strip = document.querySelector(".stories__expand-caption");
      const line =
        caption instanceof window.HTMLElement && !caption.hidden
          ? caption.textContent
          : strip instanceof window.HTMLElement && !strip.hidden
            ? strip.textContent
            : "";
      if (!(pause instanceof window.HTMLButtonElement) || !line?.trim())
        return false;
      if (pause.getAttribute("aria-disabled") === "true") return false;
      pause.click();
      return false;
    },
    null,
    { timeout: 40000 }
  );
}

async function caption(page) {
  return page.evaluate(() => {
    const cap = document.querySelector(".stories__caption");
    const strip = document.querySelector(".stories__expand-caption");
    if (
      cap instanceof window.HTMLElement &&
      !cap.hidden &&
      cap.textContent?.trim()
    ) {
      return cap.textContent.trim();
    }
    if (strip instanceof window.HTMLElement && !strip.hidden) {
      return strip.textContent?.trim() ?? "";
    }
    return "";
  });
}

async function shot(page, name, notes) {
  const layout = await page.evaluate(layoutScript);
  const path = `${outDir}/${phase}-${name}.jpg`;
  await page.screenshot({ path, type: "jpeg", quality: 78, timeout: 60000 });
  notes.push({ name: `${phase}-${name}.jpg`, ...layout });
  console.log(
    `wrote ${path} theme=${layout.theme} step=${layout.eyebrow || layout.count} brand=${layout.overlapBrand} dock=${layout.overlapDock} search=${layout.overlapSearch} tilt=${layout.overlapTilt}`
  );
}

async function openStoriesList(page, phone) {
  if (phone) {
    const more = page.locator("#more-button");
    if (await more.isVisible().catch(() => false)) {
      await more.click();
      await page.locator("#map-overlays-link").click();
    }
    await page.locator("#toolbar-body").waitFor({ state: "visible" });
  }
  const summary = page.locator(".toolbar__stories summary");
  await summary.scrollIntoViewIfNeeded();
  const open = await page
    .locator(".toolbar__stories")
    .evaluate((el) => el.open);
  if (!open) await summary.click();
  await page.locator(".toolbar__story").first().waitFor({ timeout: 15000 });
  await page.locator(".toolbar__body").evaluate((body) => {
    const fold = body.querySelector(".toolbar__stories");
    if (fold instanceof window.HTMLElement) {
      body.scrollTop = Math.max(0, fold.offsetTop - 48);
    }
  });
  await page.waitForTimeout(500);
}

async function playNamed(page, title) {
  const button = page.locator(".toolbar__story", { hasText: title });
  await button.scrollIntoViewIfNeeded();
  await button.click();
  await page.locator(".stories__card").waitFor({ state: "visible" });
  await pauseTour(page);
  await page.waitForTimeout(1800);
}

async function skipTo(page, snippet) {
  if ((await caption(page)).includes(snippet)) return;
  const skip = page.locator('button[title="Next stop"]');
  for (let step = 0; step < 6; step++) {
    if ((await caption(page)).includes(snippet)) return;
    if ((await skip.getAttribute("aria-disabled")) === "true") break;
    await skip.click();
    await page.waitForTimeout(900);
  }
  await page.waitForFunction(
    (needle) => {
      const cap = document.querySelector(".stories__caption");
      const strip = document.querySelector(".stories__expand-caption");
      const text =
        cap instanceof window.HTMLElement && !cap.hidden
          ? cap.textContent
          : strip?.textContent;
      return text?.includes(needle) ?? false;
    },
    snippet,
    { timeout: 12000 }
  );
  await page.waitForTimeout(700);
}

function themeScript(theme) {
  return () => {
    try {
      window.localStorage.setItem("roamingeye:stories-welcome", "done");
      window.localStorage.setItem("roamingeye:theme", theme);
    } catch {
      /* empty profile */
    }
  };
}

async function shootView(view) {
  const notes = [];
  for (const theme of ["dark", "light"]) {
    const page = await browser.newPage({
      viewport: { width: view.width, height: view.height },
      deviceScaleFactor: 1,
      colorScheme: theme,
      isMobile: view.phone,
      hasTouch: view.phone,
    });
    await page.addInitScript(themeScript(theme));
    await boot(page);
    await page.waitForTimeout(1600);
    await openStoriesList(page, view.phone);
    await shot(page, `stories-list-${view.name}-${theme}`, notes);

    await playNamed(page, "Saharan dust");
    await skipTo(page, "Atlantic");
    await page.evaluate(() => document.fonts.ready);
    await shot(page, `story-step-${view.name}-${theme}`, notes);
    await page.close();
  }
  return notes;
}

const all = [];
for (const view of views) {
  all.push(...(await shootView(view)));
}
await writeFile(`${outDir}/${phase}-layout.json`, JSON.stringify(all, null, 2));
await browser.close();
