import { test, expect } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * On a phone the suggestions list drops over N and 3D. Those buttons share
 * z-index 5 with an open search field and come later in the DOM, so a tap
 * on the lower right of a row hit the compass. Measured at 390x844 with
 * touch: the list covers the N button at about (289, 535), and
 * elementFromPoint at its center returned .tilt-dock__needle.
 *
 * While the list is open that point belongs to the search field. Escape
 * closes the list, and Orbit here is beside the globe again.
 */

test.describe("search suggestions over the tilt column on a phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("an open list owns the N button, then Orbit here comes back", async ({
    page,
  }) => {
    await page.goto("/");
    await awaitAppInteractive(page);
    await expect(page.locator(".tilt-dock__orbit")).toBeVisible();

    await page.locator(".search__input").click();
    await expect(page.locator(".search__results")).toHaveClass(/is-open/);

    const owner = await page.evaluate(() => {
      const needle = document.querySelector(".tilt-dock__needle");
      const search = document.querySelector(".search");
      if (!needle || !search) return "missing";
      const rect = needle.getBoundingClientRect();
      const hit = document.elementFromPoint(
        rect.left + rect.width / 2,
        rect.top + rect.height / 2
      );
      return hit && search.contains(hit) ? "search" : "other";
    });
    expect(owner).toBe("search");

    await page.locator(".search__input").press("Escape");
    await expect(page.locator(".search")).not.toHaveClass(/is-open/);
    await expect(page.locator(".tilt-dock__orbit")).toBeVisible();
  });
});
