import { test, expect } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * Paris is a city and a French department of the same name, about a
 * kilometre apart. Search used to list it under Cities and again under States.
 */

const PHONES = [
  { name: "390x844", width: 390, height: 844 },
  { name: "360x780", width: 360, height: 780 },
];

for (const phone of PHONES) {
  test(`Paris is listed once at ${phone.name}`, async ({ page }) => {
    await page.setViewportSize({ width: phone.width, height: phone.height });
    await page.goto("/");
    await awaitAppInteractive(page);
    await page.locator(".search__input").fill("Paris");
    await expect(
      page.locator(".search__group", { hasText: "Cities" })
    ).toBeVisible();
    await expect(
      page.locator(".search__result-name", { hasText: /^Paris$/ })
    ).toHaveCount(1);
    await expect(
      page.locator(".search__group", { hasText: "States" })
    ).toHaveCount(0);
  });
}
