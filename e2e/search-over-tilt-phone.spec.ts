import { test, expect } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * On a phone the search list drops over N, 3D, Whole Earth, and Orbit here.
 * Those buttons hide while the list is open so every row stays readable and
 * tappable, then come back when the list closes.
 */

test.describe("search list and the camera stack on a phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("an open list hides the camera buttons, then Escape brings them back", async ({
    page,
  }) => {
    await page.goto("/");
    await awaitAppInteractive(page);
    await expect(page.locator(".tilt-dock__orbit")).toBeVisible();

    await page.locator(".search__input").click();
    await expect(page.locator(".search__results")).toHaveClass(/is-open/);
    await expect(page.locator(".tilt-dock")).toBeHidden();

    const rowHit = await page.evaluate(() => {
      const row = document.querySelector(".search__result");
      if (!(row instanceof HTMLElement)) return "missing";
      const rect = row.getBoundingClientRect();
      const hit = document.elementFromPoint(
        rect.left + Math.min(24, rect.width / 2),
        rect.top + rect.height / 2
      );
      if (!hit) return "none";
      if (hit.closest(".search")) return "search";
      if (hit.closest(".tilt-dock")) return "tilt";
      return "other";
    });
    expect(rowHit).toBe("search");

    await page.locator(".search__input").press("Escape");
    await expect(page.locator(".search")).not.toHaveClass(/is-open/);
    await expect(page.locator(".tilt-dock__orbit")).toBeVisible();
    await expect(page.locator(".tilt-dock__compass")).toBeVisible();
  });
});
