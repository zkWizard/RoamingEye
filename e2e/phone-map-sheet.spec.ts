import { test, expect } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * On a phone, Map opens from More and used to stay open. Choosing it also
 * clicked More again, so the menu popped back open over the sheet and covered
 * Close. The sheet covered the timeline, and the grabber that could dismiss
 * it was hidden. The sheet's height was published as --toolbar-height, so
 * N, 3D, and Orbit here jumped up and sat on the search field.
 *
 * The menu stays closed, the grabber comes back as Close while the sheet is
 * open, and the 3D column stays hidden until the sheet is gone.
 */

const PHONES = [
  { name: "390x844", width: 390, height: 844 },
  { name: "360x780", width: 360, height: 780 },
];

for (const phone of PHONES) {
  test.describe(`map sheet on a ${phone.name} phone`, () => {
    test.use({
      viewport: { width: phone.width, height: phone.height },
      hasTouch: true,
      isMobile: true,
    });

    test("Close dismisses the sheet and Orbit stays off the search field", async ({
      page,
    }) => {
      await page.goto("/");
      await awaitAppInteractive(page);
      await expect(page.locator(".tilt-dock__orbit")).toBeVisible();
      await expect(page.locator(".toolbar__handle")).toBeHidden();

      await page.locator("#more-button").click();
      await page.locator("#map-overlays-link").click();
      await expect(page.locator("#toolbar")).not.toHaveClass(/is-collapsed/);
      await expect(page.locator("#more-menu")).toBeHidden();

      const close = page.getByRole("button", { name: "Close map" });
      await expect(close).toBeVisible();
      const closeBox = await close.boundingBox();
      expect(closeBox?.height ?? 0).toBeGreaterThanOrEqual(44);
      expect(closeBox?.width ?? 0).toBeGreaterThanOrEqual(44);

      await expect(page.locator(".tilt-dock")).toBeHidden();
      const searchHit = await page.evaluate(() => {
        const field = document.querySelector(".search__field");
        if (!field) return "missing";
        const rect = field.getBoundingClientRect();
        const hit = document.elementFromPoint(
          rect.right - 8,
          rect.top + rect.height / 2
        );
        return hit?.closest(".search") ? "search" : "other";
      });
      expect(searchHit).toBe("search");

      await close.click();
      await expect(page.locator("#toolbar")).toHaveClass(/is-collapsed/);
      await expect(close).toBeHidden();
      await expect(page.locator(".tilt-dock__orbit")).toBeVisible();
    });
  });
}
