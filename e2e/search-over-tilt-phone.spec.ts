import { test, expect } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * On a phone the search field sits to the right of Surprise me, so the
 * starter list drops under that field. N stays on the left of the globe
 * and should still take a tap while the list is open. Escape closes the
 * list, and Orbit here stays beside the globe.
 */

test.describe("search suggestions beside the tilt column on a phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("an open list leaves N tappable, then Escape closes it", async ({
    page,
  }) => {
    await page.goto("/");
    await awaitAppInteractive(page);
    await expect(page.locator(".tilt-dock__orbit")).toBeVisible();

    await page.locator(".search__input").click();
    await expect(page.locator(".search__results")).toHaveClass(/is-open/);

    const owner = await page.evaluate(() => {
      const needle = document.querySelector(".tilt-dock__needle");
      if (!needle) return "missing";
      const rect = needle.getBoundingClientRect();
      const hit = document.elementFromPoint(
        rect.left + rect.width / 2,
        rect.top + rect.height / 2
      );
      if (!hit) return "none";
      if (hit.closest(".search")) return "search";
      if (hit.closest(".tilt-dock")) return "tilt";
      return "other";
    });
    expect(owner).toBe("tilt");

    await page.locator(".search__input").press("Escape");
    await expect(page.locator(".search")).not.toHaveClass(/is-open/);
    await expect(page.locator(".tilt-dock__orbit")).toBeVisible();
  });
});
