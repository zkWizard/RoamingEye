import { test, expect, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * The overlay toolbar scrolls on a different axis in each layout, sideways as
 * the phone bottom bar and downward as the capped column in a short desktop
 * window, and `data-overflow` drives the edge fade that says so. Measuring
 * only one axis left the desktop case silently truncated: the overlay
 * scrollbar is painted only while scrolling, so at rest a cut-off column
 * looked complete.
 *
 * These specs assert their own premise, that the bar really does overflow at
 * the size in question, so a future layout change that gives the column room
 * fails here loudly instead of quietly turning the tests into no-ops.
 *
 * 1280x800 used to be that size. The picture row and the two-column layer
 * list now fit there, and at 1440x900, which e2e/laptop-rail.spec.ts pins.
 * The fade is checked at 1280x620, where the panel is shorter than that
 * list and the lower layers are still below the fold.
 */

const TOOLBAR = "#toolbar";

async function boot(page: Page, width: number, height: number): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.goto("/");
  await awaitAppInteractive(page);
}

/** Toggles whose box is not wholly inside the panel body's scroll port. */
async function offScreenLabels(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const el = document.querySelector("#toolbar-body");
    if (!el) throw new Error("no toolbar body");
    const box = el.getBoundingClientRect();
    return [...el.querySelectorAll(".toolbar__item")]
      .filter((b) => {
        // A closed fold's rows are not on the list. This Chromium still
        // reports a box for them, and that box sits outside the port even
        // when the open list fits and the body does not scroll.
        if (b.closest("details:not([open])")) return false;
        const r = b.getBoundingClientRect();
        return (
          r.height > 0 && (r.top < box.top - 1 || r.bottom > box.bottom + 1)
        );
      })
      .map((b) => b.querySelector(".toolbar__label")?.textContent ?? "?");
  });
}

async function maskImage(page: Page): Promise<string> {
  return page.evaluate(
    () => getComputedStyle(document.querySelector("#toolbar-body")!).maskImage
  );
}

test.describe("toolbar overflow affordance", () => {
  test("a short desktop window fades the column's hidden end", async ({
    page,
  }) => {
    await boot(page, 1280, 620);
    const toolbar = page.locator(TOOLBAR);

    // Premise: the column is capped and genuinely has toggles below the fold.
    const hidden = await offScreenLabels(page);
    expect(
      hidden.length,
      "toolbar fits at 1280x620: the fade is no longer needed here"
    ).toBeGreaterThan(0);

    // At rest the hidden items are below, so only the bottom edge fades.
    await expect(toolbar).toHaveAttribute("data-overflow", "end");
    // Chromium drops the default `to bottom` when serializing the gradient,
    // so assert the fade's presence and geometry rather than its direction.
    expect(await maskImage(page)).toContain("calc(100% - 32px)");

    // Scrolled to the bottom, the fade moves to the top edge.
    await page.locator("#toolbar-body").evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await expect(toolbar).toHaveAttribute("data-overflow", "start");
    expect(await maskImage(page)).toContain("rgb(0, 0, 0) 32px");

    // Midway both edges have items behind them.
    await page.locator("#toolbar-body").evaluate((el) => {
      el.scrollTop = Math.round((el.scrollHeight - el.clientHeight) / 2);
    });
    await expect(toolbar).toHaveAttribute("data-overflow", "both");
  });

  test("a tall desktop window fades only while the body still overflows", async ({
    page,
  }) => {
    await boot(page, 1440, 1080);
    const toolbar = page.locator(TOOLBAR);
    const overflow = await page
      .locator("#toolbar-body")
      .evaluate((el) => el.scrollHeight - el.clientHeight);
    if (overflow <= 2) {
      expect(await offScreenLabels(page)).toEqual([]);
      await expect(toolbar).toHaveAttribute("data-overflow", "none");
      expect(await maskImage(page)).toBe("none");
      return;
    }
    await expect(toolbar).toHaveAttribute("data-overflow", "end");
    expect(await maskImage(page)).toContain("calc(100% - 32px)");
  });

  test("the phone sheet fades downward, not sideways", async ({ page }) => {
    await boot(page, 390, 844);
    const toolbar = page.locator(TOOLBAR);
    await expect(toolbar).toHaveClass(/is-collapsed/);
    await expect(toolbar).toHaveAttribute("data-overflow", "none");

    // Compact chrome hides the grabber. Map opens from More, same as the
    // phone sheet smoke test. A wider phone still uses the grabber.
    const compact = await page.evaluate(() =>
      document.getElementById("app")?.classList.contains("mobile-compact-ui")
    );
    if (compact) {
      await page.locator("#more-button").click();
      await page.locator("#map-overlays-link").click();
    } else {
      await page.locator(".toolbar__handle").click();
    }
    const axes = await page.locator("#toolbar-body").evaluate((el) => ({
      x: el.scrollWidth - el.clientWidth,
      y: el.scrollHeight - el.clientHeight,
    }));
    expect(axes.y).toBeGreaterThan(2);
    expect(axes.x).toBeLessThanOrEqual(2);

    await expect(toolbar).toHaveAttribute("data-overflow", "end");
    expect(await maskImage(page)).not.toContain("to right");
    expect(await maskImage(page)).toContain("calc(100% - 32px)");

    await page.locator("#toolbar-body").evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await expect(toolbar).toHaveAttribute("data-overflow", "start");
  });
});
