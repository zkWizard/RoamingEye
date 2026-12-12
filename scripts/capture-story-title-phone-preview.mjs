// Collapsed story card on a phone, before and after the title fix.
// FRAME_PHASE=before|after
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const outDir = "docs/story-title-phone-preview";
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

async function boot(page) {
  await page.goto(`http://127.0.0.1:${port}/#story=saharan-dust-2020`, {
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

async function skipToAtlantic(page) {
  const needle = "The dust streams west over the Atlantic.";
  if ((await caption(page)).includes(needle)) return;
  const skip = page.locator('button[title="Next stop"]');
  for (let step = 0; step < 6; step++) {
    if ((await caption(page)).includes(needle)) return;
    if ((await skip.getAttribute("aria-disabled")) === "true") break;
    await skip.click();
    await page.waitForTimeout(700);
  }
  await page.waitForFunction(
    (text) => {
      const cap = document.querySelector(".stories__caption");
      const strip = document.querySelector(".stories__expand-caption");
      const shown =
        cap instanceof window.HTMLElement && !cap.hidden
          ? cap.textContent
          : strip?.textContent;
      return shown?.includes(text) ?? false;
    },
    needle,
    { timeout: 12000 }
  );
}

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
    if (!a || !b || a.hidden || b.hidden || a.w < 2 || b.w < 2) return 0;
    const x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    const y = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    return x > 2 && y > 2 ? Math.round(x * y) : 0;
  };
  const title =
    document.querySelector(".stories__card.is-strip .stories__expand-title") ||
    document.querySelector(".stories__title");
  const count =
    document.querySelector(".stories__card.is-strip .stories__count") ||
    document.querySelector(".stories__stop");
  const line = document.querySelector(".stories__expand-line");
  const titleStyle = title ? window.getComputedStyle(title) : null;
  const buttons = [
    ...document.querySelectorAll(".stories__transport .stories__button"),
  ].map((button) => {
    const rect = button.getBoundingClientRect();
    const style = window.getComputedStyle(button);
    return {
      label: button.querySelector(".stories__label")?.textContent ?? "",
      w: Math.round(rect.width),
      h: Math.round(rect.height),
      hidden: style.display === "none" || button.hidden,
    };
  });
  const card = box(document.querySelector(".stories__card"));
  const dock = box(document.querySelector(".overlay--bottom"));
  return {
    theme: document.documentElement.dataset.theme ?? "",
    strip: document.querySelector(".stories__card")?.className ?? "",
    count: count?.textContent ?? "",
    title: title?.textContent ?? "",
    whiteSpace: titleStyle?.whiteSpace ?? "",
    textOverflow: titleStyle?.textOverflow ?? "",
    scrollW: title instanceof window.HTMLElement ? title.scrollWidth : 0,
    clientW: title instanceof window.HTMLElement ? title.clientWidth : 0,
    titleBox: box(title),
    countBox: box(count),
    lineBox: box(line),
    card,
    dock,
    overlapDock: hit(card, dock),
    gapToDock: card && dock ? Math.round(dock.y - (card.y + card.h)) : null,
    buttons,
  };
}

for (const view of views) {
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
    await page.locator(".stories__card").waitFor({ state: "visible" });
    await pauseTour(page);
    await skipToAtlantic(page);
    await pauseTour(page);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1600);
    const metrics = await page.evaluate(measureScript);
    const path = `${outDir}/${phase}-story-step-${view.name}-${theme}.jpg`;
    await page.screenshot({ path, type: "jpeg", quality: 78, timeout: 60000 });
    console.log(path, JSON.stringify(metrics));
    await page.close();
  }
}

await browser.close();
