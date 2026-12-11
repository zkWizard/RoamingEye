// Stories cinema polish shots.
// FRAME_PHASE=before|after  FRAME_PORT=5173
// Writes docs/stories-polish-preview/ and a layout json beside the shots.
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const outDir = "docs/stories-polish-preview";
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
    return x > 2 && y > 2 ? Math.round(x * y) : 0;
  };
  const brand = box(document.querySelector(".brand"));
  const card = box(document.querySelector(".stories__card"));
  const dock = box(document.querySelector(".overlay--bottom"));
  const attr = box(document.querySelector(".attribution"));
  const toolbar = box(document.querySelector(".toolbar"));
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
        hidden:
          button.hidden ||
          style.display === "none" ||
          style.visibility === "hidden",
      };
    }
  );
  return {
    cinema: document.documentElement.dataset.tourCinema ?? "",
    eyebrow: document.querySelector(".stories__eyebrow")?.textContent ?? "",
    count: document.querySelector(".stories__count")?.textContent ?? "",
    title: document.querySelector(".stories__title")?.textContent ?? "",
    caption: document.querySelector(".stories__caption")?.textContent ?? "",
    brand,
    card,
    dock,
    attr,
    toolbar,
    overlapBrand: hit(card, brand),
    overlapDock: hit(card, dock),
    overlapAttr: hit(card, attr),
    buttons,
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
  await page.screenshot({ path, type: "jpeg", quality: 76, timeout: 60000 });
  notes.push({ name: `${phase}-${name}.jpg`, ...layout });
  console.log(
    `wrote ${path} cinema=${layout.cinema} brand=${layout.overlapBrand} dock=${layout.overlapDock} attr=${layout.overlapAttr}`
  );
}

async function openStoriesList(page, phone) {
  if (phone) {
    await page.locator("#more-button").click();
    await page.locator("#map-overlays-link").click();
    await page.locator("#toolbar-body").waitFor({ state: "visible" });
  }
  const summary = page.locator(".toolbar__stories summary");
  await summary.scrollIntoViewIfNeeded();
  if ((await summary.getAttribute("aria-expanded")) !== "true") {
    const open = await page
      .locator(".toolbar__stories")
      .evaluate((el) => el.open);
    if (!open) await summary.click();
  }
  await page.locator(".toolbar__story").first().waitFor({ timeout: 15000 });
  await page.locator(".toolbar__body").evaluate((body) => {
    const fold = body.querySelector(".toolbar__stories");
    if (fold instanceof window.HTMLElement)
      body.scrollTop = Math.max(0, fold.offsetTop - 40);
  });
  await page.waitForTimeout(400);
}

async function playNamed(page, title) {
  const button = page.locator(".toolbar__story", { hasText: title });
  await button.scrollIntoViewIfNeeded();
  await button.click();
  await page.locator(".stories__card").waitFor({ state: "visible" });
  await pauseTour(page);
  await page.waitForTimeout(2500);
}

async function skipTo(page, snippet) {
  const before = await caption(page);
  if (before.includes(snippet)) return;
  const skip = page.locator('button[title="Next stop"]');
  for (let step = 0; step < 6; step++) {
    if ((await caption(page)).includes(snippet)) return;
    if ((await skip.getAttribute("aria-disabled")) === "true") break;
    await skip.click();
    await page.waitForTimeout(1600);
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
  await page.waitForTimeout(1800);
}

async function shootView(view) {
  const notes = [];
  const page = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
    isMobile: view.phone,
    hasTouch: view.phone,
  });
  await page.addInitScript(() => {
    try {
      window.localStorage.setItem("roamingeye:stories-welcome", "done");
      window.localStorage.setItem("roamingeye:theme", "dark");
    } catch {
      /* empty profile */
    }
  });
  await boot(page);
  await page.waitForTimeout(2500);
  await openStoriesList(page, view.phone);
  await shot(page, `stories-list-${view.name}`, notes);
  if (process.env.FRAME_ONLY === "list") {
    await page.close();
    return notes;
  }

  await playNamed(page, "Saharan dust");
  await shot(page, `dust-stop1-${view.name}`, notes);
  await skipTo(page, "streams west");
  await shot(page, `dust-stop2-${view.name}`, notes);
  await skipTo(page, "Caribbean");
  await shot(page, `dust-stop4-${view.name}`, notes);

  if (view.phone) {
    const opener = page.locator(".stories__expand");
    if (await opener.isVisible()) {
      await opener.click();
      await page.waitForTimeout(400);
      await shot(page, `dust-open-${view.name}`, notes);
    }
  }

  await page.locator('button[title="Leave this tour"]').click();
  await page.locator(".stories__card").waitFor({ state: "hidden" });
  await boot(page);
  await page.waitForTimeout(1200);
  await openStoriesList(page, view.phone);
  await playNamed(page, "Canada's smoke");
  await skipTo(page, "Smoke builds");
  await shot(page, `canada-stop2-${view.name}`, notes);

  await page.close();
  return notes;
}

const all = [];
for (const view of views) {
  all.push(...(await shootView(view)));
}
await writeFile(`${outDir}/${phase}-layout.json`, JSON.stringify(all, null, 2));
await browser.close();
