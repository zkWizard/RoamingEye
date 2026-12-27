import { expect, test, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * Surface water used to paint dry land as opaque strips, and the dock showed
 * five colour chips with no names. The key now names the four colours a
 * visitor can still see, on a laptop and on a phone.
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
  await expect(classes).toContainText("Cloud");
  await expect(classes).not.toContainText("Not Water");
  const labels = classes.locator(".legend__key-item > :not(.legend__swatch)");
  await expect(labels).toHaveCount(4);
  for (let i = 0; i < 4; i += 1) {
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
