import { expect, test, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * Surface water used to paint dry land as opaque strips, and the dock showed
 * five colour chips with no names. The key now names the three colours a
 * visitor can still see, on a laptop and on a phone.
 *
 * Everyday visitors should also find the map on the picture row, in search,
 * and on the phone layer sheet.
 */

async function openSurfaceWater(page: Page): Promise<void> {
  // A country-scale view is enough to read the key. A close phone view can
  // stall the software renderer before the curtain lifts.
  await page.goto("/#layer=water&lat=36.15&lon=-114.4&alt=1.15&t=2024-06");
  await awaitAppInteractive(page, 60_000);
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Surface water",
    { timeout: 20_000 }
  );
  const fold = page.locator(".controls__collapse");
  if (await fold.isVisible()) {
    const collapsed = await page
      .locator(".controls")
      .evaluate((el) => el.classList.contains("is-collapsed"));
    if (collapsed) await fold.click();
  }
}

async function expectNamedWaterKey(page: Page): Promise<void> {
  const classes = page.locator(".legend__classes");
  await expect(classes).toBeVisible();
  await expect(classes).toContainText("Open water");
  await expect(classes).toContainText("Partial water");
  await expect(classes).toContainText("Snow & ice");
  await expect(classes).not.toContainText("Cloud");
  await expect(classes).not.toContainText("Not Water");
  const labels = classes.locator(".legend__key-item > :not(.legend__swatch)");
  await expect(labels).toHaveCount(3);
  for (let i = 0; i < 3; i += 1) {
    const box = await labels.nth(i).boundingBox();
    expect(box, `label ${i} has a box`).toBeTruthy();
    expect(box!.width).toBeGreaterThan(8);
    expect(box!.height).toBeGreaterThan(8);
  }
}

test("a laptop surface-water dock names every colour", async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openSurfaceWater(page);
  await expectNamedWaterKey(page);
});

test("a phone surface-water dock names every colour", async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await openSurfaceWater(page);
  await expectNamedWaterKey(page);
  const dock = page.locator(".controls");
  const dockBox = await dock.boundingBox();
  const classesBox = await page.locator(".legend__classes").boundingBox();
  expect(dockBox).toBeTruthy();
  expect(classesBox).toBeTruthy();
  expect(classesBox!.x).toBeGreaterThanOrEqual(dockBox!.x - 1);
  expect(classesBox!.x + classesBox!.width).toBeLessThanOrEqual(
    dockBox!.x + dockBox!.width + 1
  );
});

test("the picture row offers Surface water", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await awaitAppInteractive(page);
  const card = page.locator('.view-card[data-card="surface-water"]');
  await expect(card).toHaveCount(1);
  await page.getByRole("button", { name: "More views" }).click();
  await card.scrollIntoViewIfNeeded();
  await expect(card.locator(".view-card__title")).toHaveText("Surface water");
  await expect(card.locator(".view-card__blurb")).toHaveText(
    "Lakes and rivers"
  );
  const thumb = card.locator("img.view-card__thumb");
  await expect(thumb).toHaveClass(/is-ready/, { timeout: 20_000 });
  expect(
    await thumb.evaluate((img: HTMLImageElement) => img.naturalWidth)
  ).toBe(280);
});

test("lakes and rivers opens Surface water", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await page.locator(".search__input").fill("lakes and rivers");
  const row = page.locator(".search__result", { hasText: "Surface water" });
  await expect(row.first()).toBeVisible({ timeout: 10_000 });
  await row.first().click();
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Surface water",
    { timeout: 15_000 }
  );
  await expect(page.locator(".timeline__readout")).toContainText("Jun 2026");
  await expect
    .poll(
      async () => {
        // A long flight can outlast the idle pause, so keep the globe still.
        await page.keyboard.press("Shift");
        const hash = await page.evaluate(() => location.hash);
        const lat = Number(/lat=([-0-9.]+)/.exec(hash)?.[1]);
        const lon = Number(/lon=([-0-9.]+)/.exec(hash)?.[1]);
        const alt = Number(/alt=([-0-9.]+)/.exec(hash)?.[1]);
        return (
          hash.includes("layer=water") &&
          lat > 42.5 &&
          lat < 45.5 &&
          lon < -85.5 &&
          lon > -88.5 &&
          alt > 0.4 &&
          alt < 0.7
        );
      },
      { timeout: 20_000 }
    )
    .toBe(true);
});

test("a coordinate surface-water link stays on Lake Mead", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#layer=water&lat=36.10&lon=-114.40&alt=0.35");
  await awaitAppInteractive(page, 60_000);
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Surface water",
    { timeout: 20_000 }
  );
  await page.waitForTimeout(18_000);
  const hash = await page.evaluate(() => location.hash);
  const lon = Number(/lon=([-0-9.]+)/.exec(hash)?.[1]);
  expect(lon).toBeGreaterThan(-114.7);
  expect(lon).toBeLessThan(-114.1);
});

test("Lake Mead water opens Surface water ahead of the land cover story", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await page.locator(".search__input").fill("Lake Mead water");
  const water = page.locator(".search__result", { hasText: "Surface water" });
  await expect(water.first()).toBeVisible({ timeout: 10_000 });
  await expect(
    page.locator(".search__result-name", { hasText: "Lake Mead water drop" })
  ).toBeVisible({ timeout: 10_000 });
  const names = await page.locator(".search__result-name").allTextContents();
  expect(names[0]).toBe("Surface water");
  await page.locator(".search__input").press("Enter");
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Surface water",
    { timeout: 20_000 }
  );
  await expect(page.locator(".timeline__readout")).toContainText("Aug 2026");
  await expect(page.locator(".then-now-banner")).toHaveCount(0);
  await expect
    .poll(
      async () => {
        // A long flight can outlast the idle pause, so keep the globe still.
        await page.keyboard.press("Shift");
        const hash = await page.evaluate(() => location.hash);
        const lat = Number(/lat=([-0-9.]+)/.exec(hash)?.[1]);
        const lon = Number(/lon=([-0-9.]+)/.exec(hash)?.[1]);
        const alt = Number(/alt=([-0-9.]+)/.exec(hash)?.[1]);
        return (
          hash.includes("layer=water") &&
          lat > 35.5 &&
          lat < 36.5 &&
          lon < -114.2 &&
          lon > -114.8 &&
          alt > 0.7 &&
          alt < 0.95
        );
      },
      { timeout: 20_000 }
    )
    .toBe(true);
});

test("Lake Mead water drop still opens the Then vs Now story", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await page.locator(".search__input").fill("Lake Mead water drop");
  const story = page.locator(".search__result", {
    hasText: "Lake Mead water drop",
  });
  await expect(story.first()).toBeVisible({ timeout: 10_000 });
  await page.locator(".search__input").press("Enter");
  await expect(page.locator(".then-now-banner")).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Land cover",
    { timeout: 20_000 }
  );
});

test("the phone layer sheet lists Surface water", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await page.locator(".layer-selector__trigger").click();
  await expect(page.locator(".layer-selector__panel.is-open")).toBeVisible();
  await expect(
    page.locator(".layer-selector__option-name", { hasText: "Surface water" })
  ).toBeVisible();
});
