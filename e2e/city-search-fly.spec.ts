import { test, expect } from "@playwright/test";
import { awaitAppInteractive, showWelcome } from "./boot";

/**
 * A first visit still shows the welcome. Picking a city opens the place
 * card, and that card used to hide the welcome by stopping camera motion.
 * The fly then never left the whole globe. Whole Earth also passed 1100
 * as a duration, and the flyer treats that number as seconds.
 */

const FRAMES = [
  { name: "1280x800", width: 1280, height: 800, touch: false },
  { name: "390x844", width: 390, height: 844, touch: true },
] as const;

for (const frame of FRAMES) {
  test.describe(`first visit city search at ${frame.name}`, () => {
    test.use({
      viewport: { width: frame.width, height: frame.height },
      hasTouch: frame.touch,
      isMobile: frame.touch,
    });

    test.beforeEach(async ({ page }) => {
      await showWelcome(page);
    });

    test("a city search flies in, and Whole Earth zooms back out", async ({
      page,
    }) => {
      await page.goto("/");
      await awaitAppInteractive(page, 30_000, { keepIntro: true });
      await expect(page.locator("#intro")).toBeVisible();

      const input = page.locator(".search__input");
      await input.click();
      await input.fill("Quito");
      // Quito is in the shipped city list, so this does not wait on Nominatim.
      await expect(page.locator(".search__result-name").first()).toHaveText(
        "Quito",
        { timeout: 15_000 }
      );
      await page.locator(".search__result").first().click();

      await expect(page.locator("#intro")).toBeHidden();
      await expect(
        page.locator(".searched-place:not(.whats-here)")
      ).toBeVisible({ timeout: 15_000 });
      // The camera is the local city, not the whole globe the welcome left.
      await expect
        .poll(() => page.evaluate(() => location.hash), { timeout: 20_000 })
        .toContain("lat=-0.21157&lon=-78.5020");

      await page.getByRole("button", { name: /Whole Earth/ }).click();
      const readAlt = async (): Promise<number> => {
        const hash = await page.evaluate(() => location.hash);
        const alt = Number(new URLSearchParams(hash.slice(1)).get("alt"));
        return Number.isFinite(alt) ? alt : -1;
      };
      await expect.poll(readAlt, { timeout: 12_000 }).toBeGreaterThan(1.8);
      // The place card stays open. Desktop still stops at the old pullback.
      // A phone has to sit farther out, or the globe is wider than the screen.
      await expect(
        page.locator(".searched-place:not(.whats-here)")
      ).toBeVisible();
      if (frame.touch) {
        // The flight is still moving when altitude first passes 3.5.
        // Wait until the phone fit has pulled far enough for the card gap.
        await expect.poll(readAlt, { timeout: 8_000 }).toBeGreaterThan(8);
        const fit = await page.evaluate(() => {
          const hash = location.hash;
          const alt = Number(new URLSearchParams(hash.slice(1)).get("alt"));
          const distance = 1 + alt;
          const tanHalf = Math.tan((45 * Math.PI) / 180 / 2);
          const diameter =
            (1 / Math.sqrt(distance * distance - 1) / tanHalf) *
            window.innerHeight;
          const card = document
            .querySelector(".searched-place:not(.whats-here)")
            ?.getBoundingClientRect();
          const dock = document
            .querySelector(".overlay--bottom")
            ?.getBoundingClientRect();
          return {
            diameter,
            width: window.innerWidth,
            cardBottom: card?.bottom ?? 0,
            dockTop: dock?.top ?? window.innerHeight,
          };
        });
        expect(fit.diameter).toBeLessThanOrEqual(fit.width);
        expect(fit.diameter).toBeLessThanOrEqual(
          fit.dockTop - fit.cardBottom + 8
        );
        // Closing the place card gives the first-visit whole-globe fit back.
        await page.locator(".searched-place__close").click();
        await expect(
          page.locator(".searched-place:not(.whats-here)")
        ).toBeHidden();
        await expect.poll(readAlt, { timeout: 8_000 }).toBeGreaterThan(4.4);
        await expect.poll(readAlt, { timeout: 8_000 }).toBeLessThan(8);
      } else {
        await expect.poll(readAlt, { timeout: 8_000 }).toBeLessThan(2.4);
        await expect.poll(readAlt, { timeout: 8_000 }).toBeGreaterThan(2.0);
      }
    });
  });
}
