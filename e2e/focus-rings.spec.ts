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

/**
 * The view card clips overflow, so the usual outside focus ring was cut off
 * on the left, top and right. Only a thin line showed under the description,
 * and on the selected card it blended into the blue border. The open button
 * draws that ring inside the card. A pointer click must not paint it.
 */
test("a view card open button keeps its focus ring inside the card", async ({
  page,
}) => {
  const card = page.locator('.view-card[data-card="smoke"]');
  const open = card.locator(".view-card__open");
  const hit = await open.boundingBox();
  if (!hit) throw new Error("missing wildfire card");

  // A real pointer click focuses the button and must not paint the ring.
  await page.mouse.click(hit.x + hit.width / 2, hit.y + 40);
  await expect(open).toBeFocused();
  const pointer = await open.evaluate((el) => ({
    focusVisible: el.matches(":focus-visible"),
    style: getComputedStyle(el).outlineStyle,
  }));
  expect(pointer.focusVisible).toBe(false);
  expect(pointer.style).toBe("none");

  const before = await card.boundingBox();
  // Tab first so the following focus counts as keyboard focus.
  await page.keyboard.press("Tab");
  await open.focus();
  await expect(open).toBeFocused();

  const after = await card.boundingBox();
  expect(after, "the focus ring moved the card").toEqual(before);

  const ring = await open.evaluate((el) => {
    const host = el.closest(".view-card");
    if (!host) return null;
    const cs = getComputedStyle(el);
    const button = el.getBoundingClientRect();
    const bounds = host.getBoundingClientRect();
    const width = parseFloat(cs.outlineWidth);
    const offset = parseFloat(cs.outlineOffset);
    // Outer edge of the stroke. A negative offset pulls that edge inward.
    const outset = offset + width;
    const outer = {
      left: button.left - outset,
      top: button.top - outset,
      right: button.right + outset,
      bottom: button.bottom + outset,
    };
    return {
      focusVisible: el.matches(":focus-visible"),
      style: cs.outlineStyle,
      width,
      radius: parseFloat(cs.borderTopLeftRadius),
      inset: {
        left: outer.left - bounds.left,
        top: outer.top - bounds.top,
        right: bounds.right - outer.right,
        bottom: bounds.bottom - outer.bottom,
      },
    };
  });

  expect(ring).not.toBeNull();
  expect(ring?.focusVisible).toBe(true);
  expect(ring?.style, "open button fell back to the browser outline").not.toBe(
    "auto"
  );
  expect(ring?.style).not.toBe("none");
  expect(ring?.width).toBeGreaterThanOrEqual(2);
  // Top corners follow the card, so the stroke is not a square inside the curve.
  expect(ring?.radius).toBeGreaterThanOrEqual(8);
  // The selected card's blue edge is 2px. Staying at least 3px inside keeps
  // the focus ring off that edge, and inside the clip, on every side.
  expect(ring?.inset.left).toBeGreaterThanOrEqual(3);
  expect(ring?.inset.top).toBeGreaterThanOrEqual(3);
  expect(ring?.inset.right).toBeGreaterThanOrEqual(3);
  expect(ring?.inset.bottom).toBeGreaterThanOrEqual(3);
});
