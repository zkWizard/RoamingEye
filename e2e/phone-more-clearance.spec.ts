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
  await expect(page.locator("#look-link")).toHaveText("How the picture looks");
  await expect(
    page.getByRole("button", { name: /Save picture/ })
  ).toBeVisible();
  await expect(page.locator("#more-menu")).not.toContainText("PNG");
  // Share stays on the phone pill. The rows inside More share one column.
  await expect(page.locator(".share-button")).toBeVisible();
  expect(
    await page
      .locator(".share-button")
      .evaluate((el) => !el.closest("#more-menu"))
  ).toBe(true);

  const column = await page.evaluate(() => {
    const leftOf = (selector: string, part: "icon" | "label") => {
      const button = document.querySelector<HTMLElement>(selector);
      if (!button) return null;
      if (part === "icon") {
        const icon = button.querySelector("span");
        return icon ? Math.round(icon.getBoundingClientRect().left) : null;
      }
      const label = button.querySelector(
        ".export__label, .draw-button__label, .compare-button__label, .share-button__label"
      );
      if (label) return Math.round(label.getBoundingClientRect().left);
      const range = document.createRange();
      for (const node of button.childNodes) {
        if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) {
          range.selectNodeContents(node);
          return Math.round(range.getBoundingClientRect().left);
        }
      }
      return null;
    };
    const rows = [
      ".compare-button",
      ".draw-button",
      ".map-overlays-link",
      ".stories-link",
      ".export__button",
    ];
    return {
      icons: rows.map((row) => leftOf(row, "icon")),
      labels: rows.map((row) => leftOf(row, "label")),
    };
  });
  const icons = column.icons.filter((n): n is number => n !== null);
  const labels = column.labels.filter((n): n is number => n !== null);
  expect(Math.max(...icons) - Math.min(...icons)).toBeLessThanOrEqual(1);
  expect(Math.max(...labels) - Math.min(...labels)).toBeLessThanOrEqual(2);

  const behind = await page.evaluate(() => {
    const veil = getComputedStyle(document.querySelector("#app")!, "::after");
    // Left of the menu, above the compass. The compass now sits at y=420.
    const at = document.elementFromPoint(24, 300);
    return {
      veil: veil.backgroundColor,
      hit: at?.id || at?.tagName || "",
    };
  });
  expect(behind.veil).toBe("rgba(5, 7, 13, 0.32)");
  expect(behind.hit).toBe("globe");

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
