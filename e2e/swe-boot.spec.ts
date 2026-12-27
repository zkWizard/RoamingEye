import { expect, test } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * A cold `#layer=swe` link used to fall back to the satellite photo on a
 * laptop once the coarse snow-water cells looked smeared. The pill has to
 * stay on Snow water, including after the terrain mesh arrives.
 */

async function expectSnowWater(page: import("@playwright/test").Page) {
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Snow water",
    { timeout: 20_000 }
  );
  await expect(page.locator(".layer-selector__current")).not.toHaveText(
    "Satellite photo"
  );
  await expect
    .poll(() => page.evaluate(() => location.hash), { timeout: 10_000 })
    .toContain("layer=swe");
}

test("a laptop snow-water link stays on Snow water", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#layer=swe");
  await awaitAppInteractive(page);
  await expectSnowWater(page);
  await expect(page.locator(".timeline__readout")).toContainText("Mar 2025");
  await expect
    .poll(() => page.evaluate(() => location.hash), { timeout: 10_000 })
    .toContain("t=2025-03");
  // The old fallback waited for a terrain tile, so hold the view open.
  await page.waitForTimeout(12_000);
  await expectSnowWater(page);
});

test("a phone snow-water link stays on Snow water", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#layer=swe");
  await awaitAppInteractive(page);
  await expectSnowWater(page);
  await expect(page.locator(".timeline__readout")).toContainText("Mar 2025");
  await page.waitForTimeout(8_000);
  await expectSnowWater(page);
});

test("a plain visit still allows the idle turn", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await awaitAppInteractive(page);
  expect(await page.evaluate(() => location.hash)).not.toContain("lat=");
  await expect
    .poll(() => page.evaluate(() => location.hash), { timeout: 20_000 })
    .toContain("lon=");
});

test("a dated snow-water link stays on that month", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#layer=swe&t=2025-08");
  await awaitAppInteractive(page);
  await expectSnowWater(page);
  await expect(page.locator(".timeline__readout")).toContainText("Aug 2025");
  await expect
    .poll(() => page.locator("#timeline-status").textContent(), {
      timeout: 20_000,
    })
    .toContain("This month has little snow.");
});
