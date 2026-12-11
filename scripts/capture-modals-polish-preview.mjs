// Before and after shots of Share view, Data sources, and Data status.
// Usage: npm run dev, then node scripts/capture-modals-polish-preview.mjs
// FRAME_PHASE=before writes before-*.jpg. The default is after.
// FRAME_PORT defaults to 5173.
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const outDir = "docs/modals-polish-preview";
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

async function boot(page) {
  await page.addInitScript(() => {
    try {
      window.localStorage.setItem("roamingeye:stories-welcome", "done");
      window.localStorage.setItem("roamingeye:theme", "dark");
    } catch {
      /* a fresh profile is already empty */
    }
  });
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(
    `http://127.0.0.1:${port}/?shot=modals#layer=ndvi&t=2024-06`,
    {
      waitUntil: "domcontentloaded",
    }
  );
  await page.waitForFunction(
    () => {
      const loader = document.querySelector("#loader");
      return (
        window.__APP_READY__ === true &&
        !!loader &&
        globalThis.getComputedStyle(loader).visibility === "hidden"
      );
    },
    null,
    { timeout: 90000 }
  );
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
  await page.waitForTimeout(400);
}

function shot(name) {
  return `${outDir}/${phase}-${name}.jpg`;
}

async function save(page, name) {
  const file = shot(name);
  await page.screenshot({ path: file, type: "jpeg", quality: 82 });
  console.log("wrote", file);
}

const report = [];

for (const view of views) {
  const page = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });
  await boot(page);

  const share = page.locator(".share-button");
  if (view.width <= 540) {
    await page.locator("#more-button").click();
    await page.locator("#more-menu").waitFor({ state: "visible" });
  }
  await share.waitFor({ state: "visible" });
  const shareBox = await share.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const label = el.querySelector(".share-button__label");
    const labelBox = label?.getBoundingClientRect();
    return {
      button: { w: Math.round(box.width), h: Math.round(box.height) },
      label: label ? label.textContent : "",
      labelW: labelBox ? Math.round(labelBox.width) : 0,
      overflow: el.scrollWidth - el.clientWidth,
    };
  });
  await save(page, `share-${view.name}`);

  await share.click();
  await page.waitForFunction(
    () => {
      const label = document.querySelector(".share-button__label");
      if (!label || label.textContent !== "Link copied!") return false;
      const color = globalThis.getComputedStyle(label).color;
      return color.startsWith("rgb(5,") || color.startsWith("rgb(14,");
    },
    null,
    { timeout: 5000 }
  );
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  const copied = await share.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const label = el.querySelector(".share-button__label");
    const labelBox = label?.getBoundingClientRect();
    const pill = el.closest(".actions")?.getBoundingClientRect();
    const style = globalThis.getComputedStyle(el);
    return {
      label: label?.textContent ?? "",
      button: {
        x: Math.round(box.x),
        y: Math.round(box.y),
        w: Math.round(box.width),
        h: Math.round(box.height),
        right: Math.round(box.right),
      },
      labelBox: labelBox
        ? {
            w: Math.round(labelBox.width),
            right: Math.round(labelBox.right),
          }
        : null,
      pillRight: pill ? Math.round(pill.right) : null,
      viewport: window.innerWidth,
      overflow: el.scrollWidth - el.clientWidth,
      outline: style.outlineStyle,
      focusVisible: el.matches(":focus-visible"),
      active: document.activeElement === el,
    };
  });
  await save(page, `share-copied-${view.name}`);
  report.push({ view: view.name, share: shareBox, copied });

  await page.keyboard.press("Escape").catch(() => {});
  await page
    .locator("#more-button")
    .click()
    .catch(() => {});
  const sources = page.locator("#sources-link");
  if (await sources.isVisible()) await sources.click();
  else await page.locator("#providers-link").click();
  await page.locator("#providers-page").waitFor({ state: "visible" });
  await page.locator("#sources-title").waitFor({ state: "visible" });
  await page.waitForFunction(
    () => {
      const img = document.querySelector(".sources__photo");
      return img instanceof globalThis.HTMLImageElement && img.naturalWidth > 0;
    },
    null,
    { timeout: 15000 }
  );
  await page.waitForTimeout(300);
  const sourcesMetrics = await page.evaluate(() => {
    const panel = document.querySelector(".providers__panel");
    const close = document.querySelector("#providers-page .providers__close");
    const title = document.querySelector("#sources-title");
    const header = document.querySelector("#providers-page .providers__header");
    const body = document.querySelector("#providers-page .providers__body");
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        x: Math.round(r.x),
        y: Math.round(r.y),
        w: Math.round(r.width),
        h: Math.round(r.height),
      };
    };
    const closeStyle = close ? globalThis.getComputedStyle(close) : null;
    return {
      title: title?.textContent ?? "",
      titleLines: title
        ? Math.round(
            title.getBoundingClientRect().height /
              parseFloat(globalThis.getComputedStyle(title).lineHeight)
          )
        : 0,
      close: box(close),
      header: box(header),
      panelOverflow: panel ? panel.scrollWidth - panel.clientWidth : null,
      bodyOverflow: body ? body.scrollWidth - body.clientWidth : null,
      closeFocus: document.activeElement === close,
      closeFocusVisible: close ? close.matches(":focus-visible") : false,
      closeOutline: closeStyle?.outlineStyle ?? "",
      closeColor: closeStyle?.color ?? "",
    };
  });
  await save(page, `sources-${view.name}`);

  await page.locator("#sources-tab-layers").click();
  await page.waitForTimeout(250);
  await save(page, `sources-layers-${view.name}`);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);

  await page
    .locator("#more-button")
    .click()
    .catch(() => {});
  const status = page.locator("#data-status-link");
  if (await status.isVisible()) await status.click();
  else await page.locator("#fleet-link").click();
  await page.locator("#fleet-page.is-open").waitFor({ state: "visible" });
  await page
    .locator(".fleet__status")
    .filter({ hasText: "Checked at" })
    .waitFor({ state: "visible", timeout: 20000 })
    .catch(() => {});
  await page.waitForTimeout(200);
  const statusMetrics = await page.evaluate(() => {
    const panel = document.querySelector(".fleet__panel");
    const close = document.querySelector("#fleet-page .providers__close");
    const title = document.querySelector(".fleet__title");
    const header = document.querySelector(".fleet__header");
    const refresh = document.querySelector(".fleet__refresh");
    const badge = document.querySelector(".fleet__state");
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        x: Math.round(r.x),
        y: Math.round(r.y),
        w: Math.round(r.width),
        h: Math.round(r.height),
      };
    };
    return {
      title: title?.innerText ?? "",
      close: box(close),
      header: box(header),
      refresh: box(refresh),
      badge: badge
        ? {
            text: badge.textContent,
            transform: globalThis.getComputedStyle(badge).textTransform,
            box: box(badge),
          }
        : null,
      panelOverflow: panel ? panel.scrollWidth - panel.clientWidth : null,
      closeFocus: document.activeElement === close,
      closeFocusVisible: close ? close.matches(":focus-visible") : false,
      status: document.querySelector(".fleet__status")?.textContent ?? "",
    };
  });
  await save(page, `status-${view.name}`);

  const close = page.locator("#fleet-page .providers__close");
  await close.click();
  const afterClose = await page.evaluate(() => {
    const active = document.activeElement;
    return {
      tag: active?.tagName ?? "",
      id: active?.id ?? "",
      className: active?.className ?? "",
      focusVisible:
        active instanceof globalThis.Element &&
        active.matches(":focus-visible"),
      outline:
        active instanceof globalThis.Element
          ? globalThis.getComputedStyle(active).outlineStyle
          : "",
    };
  });
  report.push({
    view: view.name,
    sources: sourcesMetrics,
    status: statusMetrics,
    afterClose,
  });

  await page.close();
}

await writeFile(
  `${outDir}/${phase}-metrics.json`,
  JSON.stringify(report, null, 2)
);
console.log(JSON.stringify(report, null, 2));
await browser.close();
