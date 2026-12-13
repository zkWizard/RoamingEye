import { expect, test, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * Compare draws the globe twice and scissors it on the split, so a country
 * pill that crosses the line is cut in half. The date badges used to sit on
 * that same pill. These specs check the live layout: every drawn name stays
 * wholly on one side of the line and off the badges.
 */

interface LabelBox {
  name: string;
  x: number;
  y: number;
  halfW: number;
  halfH: number;
}

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

declare global {
  interface Window {
    __ATLAS_LABELS__?: LabelBox[];
  }
}

function misses(label: LabelBox, rect: Rect, gap: number): boolean {
  const left = label.x - label.halfW;
  const right = label.x + label.halfW;
  const top = label.y - label.halfH;
  const bottom = label.y + label.halfH;
  return (
    right < rect.left - gap ||
    left > rect.right + gap ||
    bottom < rect.top - gap ||
    top > rect.bottom + gap
  );
}

async function openCompare(page: Page, phone: boolean): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem("roamingeye:theme", "dark");
  });
  await page.goto("/");
  await awaitAppInteractive(page);
  if (phone) {
    await page.locator("#more-button").click();
    await page.locator("#more-menu").waitFor({ state: "visible" });
  }
  await page.locator(".compare-button").click();
  await expect(page.locator(".compare-divider.is-visible")).toBeVisible({
    timeout: 20_000,
  });
  // The name list from the frame before Compare still has the old boxes.
  // Wait until this frame's pills sit wholly on one side of the line.
  await page.waitForFunction(
    () => {
      const labels = window.__ATLAS_LABELS__;
      if (!Array.isArray(labels)) return false;
      const divider = document.getElementById("compare-divider");
      if (!(divider instanceof HTMLElement)) return false;
      if (!divider.classList.contains("is-visible")) return false;
      const strip = divider.getBoundingClientRect();
      const mid = strip.left + strip.width / 2;
      return labels.every((label) => {
        const right = label.x + label.halfW;
        const left = label.x - label.halfW;
        return right < mid - 2 || left > mid + 2;
      });
    },
    null,
    { timeout: 20_000 }
  );
}

async function layout(page: Page) {
  return page.evaluate(() => {
    const divider = document.querySelector("#compare-divider");
    if (!(divider instanceof HTMLElement)) return null;
    const strip = divider.getBoundingClientRect();
    const mid = strip.left + strip.width / 2;
    const boxes = (
      selector: string
    ): { left: number; top: number; right: number; bottom: number }[] =>
      [...divider.querySelectorAll(selector)].map((el) => {
        const box = el.getBoundingClientRect();
        return {
          left: box.left,
          top: box.top,
          right: box.right,
          bottom: box.bottom,
        };
      });
    return {
      mid,
      lineTop: strip.top,
      lineBottom: strip.bottom,
      labels: window.__ATLAS_LABELS__ ?? [],
      chips: boxes(".compare-divider__chip"),
      handle: boxes(".compare-divider__handle"),
      width: window.innerWidth,
      height: window.innerHeight,
    };
  });
}

test("a laptop compare keeps country names whole", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openCompare(page, false);
  const frame = await layout(page);
  expect(frame).not.toBeNull();
  if (!frame) return;
  const seam = {
    left: frame.mid - 1,
    top: frame.lineTop,
    right: frame.mid + 1,
    bottom: frame.lineBottom,
  };
  const blocked = [...frame.chips, ...frame.handle, seam];
  const hit = frame.labels.filter((label) =>
    blocked.some((rect) => !misses(label, rect, 2))
  );
  expect(hit, JSON.stringify(frame.labels)).toEqual([]);
  const states = frame.labels.find((label) => label.name === "United States");
  expect(states).toBeTruthy();
  if (!states) return;
  const onLeft = states.x + states.halfW < frame.mid - 4;
  const onRight = states.x - states.halfW > frame.mid + 4;
  expect(onLeft || onRight).toBe(true);
  for (const chip of frame.chips) {
    expect(chip.top).toBeGreaterThan(frame.height * 0.55);
    expect(chip.left).toBeGreaterThanOrEqual(0);
    expect(chip.right).toBeLessThanOrEqual(frame.width);
    expect(chip.bottom).toBeLessThanOrEqual(frame.height);
  }
});

test("a phone compare keeps the date badges off the globe names", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openCompare(page, true);
  const frame = await layout(page);
  expect(frame).not.toBeNull();
  if (!frame) return;
  const seam = {
    left: frame.mid - 1,
    top: frame.lineTop,
    right: frame.mid + 1,
    bottom: frame.lineBottom,
  };
  const blocked = [...frame.chips, ...frame.handle, seam];
  const hit = frame.labels.filter((label) =>
    blocked.some((rect) => !misses(label, rect, 2))
  );
  expect(hit, JSON.stringify(frame.labels)).toEqual([]);
  expect(frame.chips.length).toBe(2);
  for (const chip of frame.chips) {
    expect(chip.bottom).toBeLessThan(frame.height * 0.4);
    expect(chip.left).toBeGreaterThanOrEqual(0);
    expect(chip.right).toBeLessThanOrEqual(frame.width);
    expect(chip.top).toBeGreaterThanOrEqual(0);
  }
  const brand = await page.locator(".brand").boundingBox();
  expect(brand).not.toBeNull();
  if (!brand) return;
  for (const chip of frame.chips) {
    const clear =
      chip.right < brand.x ||
      chip.left > brand.x + brand.width ||
      chip.bottom < brand.y ||
      chip.top > brand.y + brand.height;
    expect(clear).toBe(true);
  }
});
