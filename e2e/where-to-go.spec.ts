import { expect, test, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * Where should I go should open on a handful of places for this month,
 * fly on one tap, name the landing place, and keep the panel off Explore
 * and the timeline.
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
    const finder = document.querySelector("#where-to-go");
    const finderBox = box(finder);
    const cards = [...document.querySelectorAll("#where-to-go [data-fly]")];
    const visibleCards = cards.filter((card) => {
      if (!(card instanceof HTMLElement) || !finderBox) return false;
      const r = card.getBoundingClientRect();
      return r.top >= finderBox.top - 1 && r.bottom <= finderBox.bottom + 1;
    }).length;
    return {
      width: window.innerWidth,
      height: window.innerHeight,
      finder: finderBox,
      explore: box(document.querySelector("#explore")),
      tilt: box(document.querySelector(".tilt-dock")),
      dock: box(document.querySelector("#controls")),
      search: box(document.querySelector(".search")),
      cards: cards.length,
      visibleCards,
      lead: document.querySelector(".where-to-go__lead")?.textContent ?? "",
      reason:
        document.querySelector(".where-to-go__note")?.textContent?.trim() ?? "",
      temps:
        document.querySelector(".where-to-go__temps")?.textContent?.trim() ??
        "",
      note:
        document.querySelector(".where-to-go__fine")?.textContent?.trim() ?? "",
      landed:
        document.querySelector("#where-to-go-landed")?.textContent?.trim() ??
        "",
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
  expect(overlaps(framed.finder, framed.search)).toBe(false);
  expect(overlaps(framed.finder, framed.explore)).toBe(false);
  if (phone) {
    expect(framed.finder.left).toBeLessThanOrEqual(12);
    expect(framed.finder.right).toBeGreaterThanOrEqual(framed.width - 12);
    expect(framed.tilt).toBeNull();
    if (framed.dock) {
      expect(framed.finder.bottom).toBeLessThanOrEqual(framed.dock.top + 1);
    }
  } else {
    expect(overlaps(framed.finder, framed.tilt)).toBe(false);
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
    const phone = size.width <= 540;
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
    expect(opened.temps).toContain("Highs ");
    expect(opened.note).toContain("Usual weather");
    expectCleanFinder(opened, phone);
    if (phone) {
      expect(opened.visibleCards).toBeGreaterThanOrEqual(2);
    } else {
      expect(opened.visibleCards).toBeGreaterThanOrEqual(3);
    }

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
    expectCleanFinder(snow, phone);

    const city =
      (await page
        .locator("#where-to-go .where-to-go__place")
        .first()
        .textContent()) ?? "";
    await page.locator("#where-to-go [data-fly]").first().click();
    await expect(page.locator("#where-to-go")).toBeVisible();
    await expect(page.locator("#where-to-go-landed")).toBeVisible();
    await expect(page.locator("[data-back-finder]")).toHaveText(
      "Back to places"
    );
    const landed = await layout(page);
    expect(landed.landed.startsWith("You are in ")).toBe(true);
    expect(landed.landed).toContain(city.split(",")[0] ?? city);
    expect(overlaps(landed.finder, landed.dock)).toBe(false);
    expect(overlaps(landed.finder, landed.explore)).toBe(false);
    await expect(page.locator(".where-to-go-pins")).toBeHidden();
    await expect(page.locator(".tilt-dock")).toBeVisible();
    await expect(page.locator("#controls")).toBeVisible();
    await expect(page.locator("#explore")).toBeVisible();
    if (phone && landed.finder && landed.tilt) {
      expect(landed.finder.bottom).toBeLessThanOrEqual(landed.tilt.top + 1);
    }

    await page.locator("[data-back-finder]").click();
    await expect(page.locator(".where-to-go__lead")).toBeVisible();
    await expect(page.locator("#where-to-go [data-fly]").first()).toBeVisible();

    await page.locator("[data-close-finder]").click();
    await expect(page.locator("#where-to-go")).toBeHidden();
    await expect(page.locator("#discover-open")).toBeVisible();
    await expect(page.locator(".tilt-dock")).toBeVisible();
  }
});
