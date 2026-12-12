import { test, expect, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * The phone story strip's shot line used to stay on one line and cut the
 * sentence off mid-word. It now wraps to two lines, then ellipsizes, and a
 * short line keeps that same height so the strip and the compass do not
 * jump between shots. The step pill sits above the title, so a long title
 * uses the full width instead of ending in an ellipsis. The full card and
 * the desktop corner card still show the sentence in full.
 */

const PHONES = [
  { width: 390, height: 844 },
  { width: 360, height: 740 },
];

const SHORT = "Spring winds lift dust off the Sahara.";
const LONG =
  "Holding over central Canada, where the summer smoke is thickest, and then the plume keeps going east for a very long time past New York.";

async function readStrip(page: Page) {
  return page.evaluate(
    ({ short, long }) => {
      const caption = document.querySelector(
        ".stories__expand-caption"
      ) as HTMLElement | null;
      const title = document.querySelector(
        ".stories__expand-title"
      ) as HTMLElement | null;
      const card = document.querySelector(
        ".stories__card"
      ) as HTMLElement | null;
      const dock = document.querySelector(".overlay--bottom");
      const tilt = document.querySelector(".tilt-dock");
      if (!caption || !title || !card || !dock || !tilt) return null;
      const measure = (text: string) => {
        caption.hidden = false;
        caption.textContent = text;
        const cs = getComputedStyle(caption);
        const box = caption.getBoundingClientRect();
        const cardBox = card.getBoundingClientRect();
        const dockBox = dock.getBoundingClientRect();
        const tiltBox = tilt.getBoundingClientRect();
        const titleBox = title.getBoundingClientRect();
        const titleCs = getComputedStyle(title);
        return {
          whiteSpace: cs.whiteSpace,
          clamp: cs.webkitLineClamp,
          captionH: Math.round(box.height),
          cardH: Math.round(cardBox.height),
          lineHeight: Math.round(parseFloat(cs.lineHeight)),
          gapToDock: Math.round(dockBox.top - cardBox.bottom),
          gapToTilt: Math.round(cardBox.top - tiltBox.bottom),
          stripHeight: card.dataset.stripHeight ?? "",
          titleWhiteSpace: titleCs.whiteSpace,
          titleH: Math.round(titleBox.height),
          titleLine: Math.round(parseFloat(titleCs.lineHeight)),
        };
      };
      const shortLine = measure(short);
      const longLine = measure(long);
      caption.hidden = true;
      const hiddenDisplay = getComputedStyle(caption).display;
      caption.hidden = false;
      caption.textContent = long;
      return { shortLine, longLine, hiddenDisplay };
    },
    { short: SHORT, long: LONG }
  );
}

for (const viewport of PHONES) {
  test(`the shot line wraps to two lines at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/#story=canada-smoke-2023");
    await awaitAppInteractive(page);
    const card = page.locator(".stories__card");
    await expect(card).toBeVisible();
    await expect(card).toHaveClass(/is-strip/);
    await expect(card).not.toHaveClass(/is-open/);
    await expect(card).toHaveAttribute("data-strip-height", /^\d+$/);

    const metrics = await readStrip(page);
    expect(metrics).not.toBeNull();
    if (!metrics) return;

    expect(metrics.shortLine.whiteSpace).toBe("normal");
    expect(metrics.shortLine.clamp).toBe("2");
    expect(metrics.longLine.clamp).toBe("2");
    expect(metrics.shortLine.titleWhiteSpace).toBe("normal");
    // Two lines, and a short sentence reserves the same box.
    expect(metrics.shortLine.captionH).toBeGreaterThan(
      metrics.shortLine.lineHeight + 4
    );
    expect(metrics.shortLine.captionH).toBeLessThanOrEqual(
      metrics.shortLine.lineHeight * 2 + 2
    );
    expect(metrics.longLine.captionH).toBe(metrics.shortLine.captionH);
    expect(metrics.longLine.cardH).toBe(metrics.shortLine.cardH);
    // The strip sits above the timeline, and the compass sits above the strip.
    expect(metrics.shortLine.gapToDock).toBeGreaterThanOrEqual(4);
    expect(metrics.shortLine.gapToTilt).toBeGreaterThanOrEqual(8);
    expect(
      Math.abs(Number(metrics.shortLine.stripHeight) - metrics.shortLine.cardH)
    ).toBeLessThanOrEqual(1);
    expect(metrics.hiddenDisplay).toBe("none");

    const longTitle = await page.evaluate(() => {
      const title = document.querySelector(
        ".stories__expand-title"
      ) as HTMLElement | null;
      const count = document.querySelector(
        ".stories__count"
      ) as HTMLElement | null;
      const line = document.querySelector(
        ".stories__expand-line"
      ) as HTMLElement | null;
      const cardEl = document.querySelector(
        ".stories__card"
      ) as HTMLElement | null;
      const dock = document.querySelector(".overlay--bottom");
      if (!title || !count || !line || !cardEl || !dock) return null;
      const original = title.textContent;
      title.textContent = "Saharan dust crosses the Atlantic";
      const titleBox = title.getBoundingClientRect();
      const countBox = count.getBoundingClientRect();
      const lineBox = line.getBoundingClientRect();
      const cardBox = cardEl.getBoundingClientRect();
      const dockBox = dock.getBoundingClientRect();
      const cs = getComputedStyle(title);
      const buttons = [
        ...cardEl.querySelectorAll(".stories__transport .stories__button"),
      ].map((button) => Math.round(button.getBoundingClientRect().height));
      const result = {
        text: title.textContent,
        whiteSpace: cs.whiteSpace,
        scrollW: title.scrollWidth,
        clientW: title.clientWidth,
        titleW: Math.round(titleBox.width),
        lineW: Math.round(lineBox.width),
        badgeAbove: countBox.bottom <= titleBox.top + 1,
        gapToDock: Math.round(dockBox.top - cardBox.bottom),
        buttons,
      };
      title.textContent = original;
      return result;
    });
    expect(longTitle).not.toBeNull();
    expect(longTitle?.text).toBe("Saharan dust crosses the Atlantic");
    expect(longTitle?.whiteSpace).toBe("normal");
    expect(longTitle?.scrollW).toBeLessThanOrEqual(
      (longTitle?.clientW ?? 0) + 1
    );
    expect(
      Math.abs((longTitle?.titleW ?? 0) - (longTitle?.lineW ?? 0))
    ).toBeLessThanOrEqual(2);
    expect(longTitle?.badgeAbove).toBe(true);
    expect(longTitle?.gapToDock).toBeGreaterThanOrEqual(4);
    expect(longTitle?.buttons).toEqual([44, 44, 44]);

    await page.locator(".stories__expand").click();
    await expect(card).toHaveClass(/is-open/);
    const full = page.locator(".stories__caption");
    await expect(full).toBeVisible();
    const open = await page.evaluate(() => {
      const caption = document.querySelector(".stories__caption");
      const body = document.querySelector(".stories__expand-body");
      const cardEl = document.querySelector(".stories__card");
      if (!caption || !body || !cardEl) return null;
      const cs = getComputedStyle(caption);
      return {
        clamp: cs.webkitLineClamp,
        whiteSpace: cs.whiteSpace,
        bodyDisplay: getComputedStyle(body).display,
        stripHeight: (cardEl as HTMLElement).dataset.stripHeight ?? "",
      };
    });
    expect(open).not.toBeNull();
    expect(open?.clamp).toBe("none");
    expect(open?.whiteSpace).toBe("normal");
    expect(open?.bodyDisplay).toBe("none");
    // Framing keeps the compact strip's height while the card is open.
    expect(open?.stripHeight).toBe(metrics.shortLine.stripHeight);
  });
}

test("a desktop story keeps the corner card", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#story=canada-smoke-2023");
  await awaitAppInteractive(page);
  const card = page.locator(".stories__card");
  await expect(card).toBeVisible();
  await expect(card).not.toHaveClass(/is-strip/);
  await expect(page.locator(".stories__expand")).toBeHidden();
  await expect(page.locator(".stories__caption")).toBeVisible();
  const desktopTitle = await page.locator(".stories__title").evaluate((el) => {
    const cs = getComputedStyle(el);
    return { whiteSpace: cs.whiteSpace, overflow: cs.overflow };
  });
  expect(desktopTitle.whiteSpace).not.toBe("nowrap");
  expect(desktopTitle.overflow).not.toBe("hidden");
  const clamp = await page
    .locator(".stories__caption")
    .evaluate((el) => getComputedStyle(el).webkitLineClamp);
  expect(clamp).toBe("none");
});
