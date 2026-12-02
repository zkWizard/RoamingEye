import { test, expect, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * Controls that only appear once a panel is open never joined the resting
 * tab walk, so they kept the browser's 1px auto outline. The accent ring
 * is what a keyboard user has to see on those stops too (WCAG 2.4.7).
 */

test.use({ viewport: { width: 1440, height: 900 } });

async function ringOf(page: Page): Promise<{ style: string; width: number }> {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!el) return { style: "missing", width: 0 };
    const cs = getComputedStyle(el);
    return { style: cs.outlineStyle, width: parseFloat(cs.outlineWidth) };
  });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await awaitAppInteractive(page);
});

test("a layer choice shows the app focus ring", async ({ page }) => {
  await page.evaluate(() => document.body.focus());
  for (let i = 0; i < 80; i += 1) {
    await page.keyboard.press("Tab");
    const kind = await page.evaluate(() => {
      const el = document.activeElement;
      if (el?.classList.contains("search__input")) return "search";
      if (el?.classList.contains("layer-selector__trigger")) return "layer";
      return "";
    });
    if (kind === "search") await page.keyboard.press("Escape");
    if (kind === "layer") break;
  }
  await expect(page.locator(".layer-selector__trigger")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator(".layer-selector__panel")).toHaveClass(/is-open/);
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".layer-selector__option").nth(1)).toBeFocused();
  const ring = await ringOf(page);
  expect(ring.style, "layer choice fell back to the browser outline").not.toBe(
    "auto"
  );
  expect(ring.style).not.toBe("none");
  expect(ring.width).toBeGreaterThanOrEqual(2);
});

test("the probe close button shows the app focus ring", async ({ page }) => {
  await page.locator("#globe").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".probe.is-open")).toHaveCount(1);
  for (let i = 0; i < 80; i += 1) {
    await page.keyboard.press("Tab");
    const onClose = await page.evaluate(() =>
      Boolean(document.activeElement?.classList.contains("probe__close"))
    );
    if (onClose) break;
  }
  await expect(page.locator(".probe__close")).toBeFocused();
  const ring = await ringOf(page);
  expect(ring.style, "probe close fell back to the browser outline").not.toBe(
    "auto"
  );
  expect(ring.style).not.toBe("none");
  expect(ring.width).toBeGreaterThanOrEqual(2);
});
