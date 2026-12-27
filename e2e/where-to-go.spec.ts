import { expect, test, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * Where should I go should open on a handful of places for this month,
 * fly on one tap, and keep the panel off Explore, the camera row, and
 * the timeline.
 */

interface Box {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

function overlaps(a: Box | null, b: Box | null): boolean {
  return (
    !!a &&
    !!b &&
    !(
      a.right <= b.left + 1 ||
      a.left >= b.right - 1 ||
      a.bottom <= b.top + 1 ||
      a.top >= b.bottom - 1
    )
  );
}

async function layout(page: Page) {
  return page.evaluate(() => {
    const box = (el: Element | null): Box | null => {
      if (!(el instanceof HTMLElement) || el.hidden) return null;
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") {
        return null;
      }
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return null;
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
    };
    return {
      width: window.innerWidth,
      height: window.innerHeight,
      finder: box(document.querySelector("#where-to-go")),
      explore: box(document.querySelector("#explore")),
      tilt: box(document.querySelector(".tilt-dock")),
      dock: box(document.querySelector("#controls")),
      search: box(document.querySelector(".search")),
      cards: document.querySelectorAll("#where-to-go [data-fly]").length,
      lead: document.querySelector(".where-to-go__lead")?.textContent ?? "",
      reason:
        document.querySelector(".where-to-go__note")?.textContent?.trim() ?? "",
    };
  });
}

function expectCleanFinder(
  framed: Awaited<ReturnType<typeof layout>>,
  phone: boolean
): void {
  expect(framed.finder).not.toBeNull();
  if (!framed.finder) return;
  expect(framed.finder.left).toBeGreaterThanOrEqual(0);
  expect(framed.finder.top).toBeGreaterThanOrEqual(0);
  expect(framed.finder.right).toBeLessThanOrEqual(framed.width + 1);
  expect(framed.finder.bottom).toBeLessThanOrEqual(framed.height + 1);
  expect(overlaps(framed.finder, framed.dock)).toBe(false);
  expect(overlaps(framed.finder, framed.tilt)).toBe(false);
  expect(overlaps(framed.finder, framed.search)).toBe(false);
  expect(overlaps(framed.finder, framed.explore)).toBe(false);
  if (phone) {
    if (framed.dock) {
      expect(framed.finder.bottom).toBeLessThanOrEqual(framed.dock.top + 1);
    }
    if (framed.tilt) {
      expect(framed.finder.left).toBeGreaterThanOrEqual(framed.tilt.right - 1);
    }
  } else {
    if (framed.explore) {
      expect(framed.finder.top).toBeGreaterThanOrEqual(
        framed.explore.bottom - 1
      );
    }
    if (framed.tilt) {
      expect(framed.finder.bottom).toBeLessThanOrEqual(framed.tilt.top + 1);
    }
  }
}

async function openFinder(page: Page): Promise<void> {
  await page.locator("#discover-open").click();
  await expect(page.locator("#discover-panel")).toBeVisible();
  await page.locator('[data-discover="wheretogo"]').click();
  await expect(page.locator("#where-to-go")).toBeVisible();
}

test("Where should I go offers a handful of places and stays clear", async ({
  page,
}) => {
  test.setTimeout(150_000);

  for (const size of [
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(size);
    await page.goto("/");
    await awaitAppInteractive(page);
    await openFinder(page);
    await expect(page.locator(".where-to-go__lead")).toHaveText(
      "Pick a month or a mood, then fly there."
    );
    const opened = await layout(page);
    expect(opened.cards).toBeGreaterThan(0);
    expect(opened.cards).toBeLessThanOrEqual(5);
    expect(opened.reason.length).toBeGreaterThan(12);
    expectCleanFinder(opened, size.width <= 540);

    await page.locator('[data-month="7"]').click();
    await expect(page.locator('[data-month="7"]')).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    await page.locator('[data-mood="snow"]').click();
    await expect(page.locator('[data-mood="snow"]')).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    const snow = await layout(page);
    expect(snow.cards).toBeGreaterThan(0);
    expect(snow.cards).toBeLessThanOrEqual(5);
    expectCleanFinder(snow, size.width <= 540);

    await page.locator("#where-to-go [data-fly]").first().click();
    await expect(page.locator("#where-to-go")).toBeHidden();
    await expect(page.locator(".where-to-go-pins")).toBeHidden();
    await expect(page.locator("#discover-open")).toBeVisible();
    await expect(page.locator(".tilt-dock")).toBeVisible();
    await expect(page.locator("#controls")).toBeVisible();
    await expect(page.locator("#explore")).toBeVisible();
  }
});
