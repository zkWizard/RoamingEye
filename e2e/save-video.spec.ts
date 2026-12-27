import { expect, test, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * Save video opens a card that names the clip, offers only the choices
 * this view can make, and keeps Cancel, progress, and the saved line
 * clear of Explore, the camera buttons, and the timeline.
 */

interface Box {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

function overlaps(a: Box | null, b: Box | null): boolean {
  return (
    !!a &&
    !!b &&
    !(
      a.right <= b.left + 1 ||
      a.left >= b.right - 1 ||
      a.bottom <= b.top + 1 ||
      a.top >= b.bottom - 1
    )
  );
}

async function boxes(page: Page) {
  return page.evaluate(() => {
    const box = (el: Element | null): Box | null => {
      if (!(el instanceof HTMLElement) || el.hidden) return null;
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") {
        return null;
      }
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return null;
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
    };
    return {
      card: box(document.querySelector(".reader-sheet")),
      explore: box(document.querySelector("#explore")),
      tilt: box(document.querySelector(".tilt-dock")),
      dock: box(document.querySelector(".overlay--bottom")),
    };
  });
}

async function openSaveVideo(page: Page, phone: boolean): Promise<void> {
  if (phone) {
    await page.locator("#more-button").click();
    await page.locator("#map-overlays-link").click();
  }
  await page.getByRole("button", { name: /Save video/ }).click();
  await expect(page.locator(".reader-sheet")).toBeVisible();
}

async function expectClear(page: Page, label: string): Promise<void> {
  const layout = await boxes(page);
  expect(layout.card, label).not.toBeNull();
  expect(overlaps(layout.card, layout.explore), `${label} explore`).toBe(false);
  expect(overlaps(layout.card, layout.tilt), `${label} camera`).toBe(false);
  expect(overlaps(layout.card, layout.dock), `${label} timeline`).toBe(false);
}

test("the Save video card names the clip and offers the years and a circle", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await openSaveVideo(page, false);
  const sheet = page.locator(".reader-sheet");
  await expect(sheet).toContainText("Make a short video of Earth.");
  await expect(sheet).toContainText("Greenery");
  await expect(
    page.getByRole("button", { name: /Play over the years/ })
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Turn the Earth/ })
  ).toBeVisible();
  const text = await sheet.innerText();
  expect(text).not.toContain("\u2014");
  await expectClear(page, "1280x800");
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
});

test("a still view says it has no history and still offers a circle", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#photo=1");
  await awaitAppInteractive(page);
  await openSaveVideo(page, false);
  const sheet = page.locator(".reader-sheet");
  await expect(sheet).toContainText("has no history to play");
  await expect(
    page.getByRole("button", { name: /Play over the years/ })
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /Turn the Earth/ })
  ).toBeVisible();
});

test("Cancel stops the years clip and puts the month back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#layer=ndvi&t=2026-11");
  await awaitAppInteractive(page);
  const before = await page.locator(".timeline__readout").innerText();
  await openSaveVideo(page, false);
  await page.getByRole("button", { name: /Play over the years/ }).click();
  await expect(page.locator(".reader-sheet__cancel")).toBeVisible();
  await expect(page.locator(".reader-sheet__meter")).toBeVisible();
  await expect(page.locator(".reader-sheet__body")).toBeHidden();
  await expect(page.locator(".reader-sheet__note")).toBeHidden();
  await expect(page.locator(".timeline__readout")).not.toHaveText(before, {
    timeout: 20_000,
  });
  await page.locator(".reader-sheet__cancel").click();
  await expect(page.locator(".reader-sheet")).toContainText(
    "Stopped. Nothing was saved."
  );
  await expect(page.locator(".timeline__readout")).toHaveText(before, {
    timeout: 10_000,
  });
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
});

for (const size of [
  { w: 1440, h: 900, phone: false },
  { w: 390, h: 844, phone: true },
]) {
  test(`the Save video card stays clear at ${size.w}x${size.h}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: size.w, height: size.h });
    await page.goto("/");
    await awaitAppInteractive(page);
    await openSaveVideo(page, size.phone);
    await expect(page.locator(".reader-sheet")).toContainText("Save video");
    await expect(
      page.getByRole("button", { name: /Turn the Earth/ })
    ).toBeVisible();
    await expectClear(page, `${size.w}x${size.h}`);
    if (size.phone) {
      await expect(page.locator(".tilt-dock")).toBeHidden();
      const card = await page.locator(".reader-sheet").boundingBox();
      expect(card?.width ?? 0).toBeGreaterThan(340);
    } else {
      const card = await page.locator(".reader-sheet").boundingBox();
      expect(card?.x ?? 999).toBeLessThan(80);
    }
  });
}

test("a laptop Save video card stays on the left of the globe", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await openSaveVideo(page, false);
  const card = await page.locator(".reader-sheet").boundingBox();
  expect(card).not.toBeNull();
  expect(card!.x + card!.width).toBeLessThan(640);
  await expectClear(page, "1280x800 left");
});
