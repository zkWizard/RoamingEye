import { test, expect } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * At 390x844 with a coarse pointer each More row is 44px, so the menu is
 * taller than the gap above the timeline. Keyboard shortcuts and Dark theme
 * used to sit on that sheet. The menu now stops above it and scrolls.
 */

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});

test("the More menu stays clear of the timeline on a phone", async ({
  page,
}) => {
  await page.goto("/");
  await awaitAppInteractive(page);
  await page.locator("#more-button").click();
  await expect(page.locator("#more-menu")).toBeVisible();
  await expect(page.locator("#look-link")).toHaveText("Picture style");

  const gap = await page.evaluate(() => {
    const menu = document.querySelector("#more-menu")!.getBoundingClientRect();
    const dock = document
      .querySelector(".overlay--bottom")!
      .getBoundingClientRect();
    return dock.top - menu.bottom;
  });
  expect(gap).toBeGreaterThanOrEqual(8);

  const theme = page.locator(".theme-toggle");
  await theme.evaluate((el) => el.scrollIntoView({ block: "nearest" }));
  const placed = await page.evaluate(() => {
    const row = document
      .querySelector(".theme-toggle")!
      .getBoundingClientRect();
    const dock = document
      .querySelector(".overlay--bottom")!
      .getBoundingClientRect();
    const at = document.elementFromPoint(
      row.left + row.width / 2,
      row.top + row.height / 2
    );
    return {
      clear: dock.top - row.bottom,
      hit: at?.closest(".theme-toggle") ? "theme" : "other",
    };
  });
  expect(placed.clear).toBeGreaterThanOrEqual(4);
  expect(placed.hit).toBe("theme");

  await page.evaluate(() => {
    const card = document.createElement("div");
    card.className = "answer-card";
    card.textContent = "The space station is over the Atlantic Ocean";
    card.style.minHeight = "70vh";
    document.body.appendChild(card);
  });
  await page
    .locator("#sources-link")
    .evaluate((el) => el.scrollIntoView({ block: "nearest" }));
  const covered = await page.evaluate(() => {
    const row = document
      .querySelector("#sources-link")!
      .getBoundingClientRect();
    const at = document.elementFromPoint(
      row.left + row.width / 2,
      row.top + row.height / 2
    );
    return at?.closest("#sources-link") ? "menu" : "other";
  });
  expect(covered).toBe("menu");
});
