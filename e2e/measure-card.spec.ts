import { expect, test, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * Measure should open on a plain card with sample routes, then frame a
 * pair and keep the card off Explore, the camera row, and the timeline.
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
    const card = box(document.querySelector(".measure-ui:not([hidden])"));
    return {
      width: window.innerWidth,
      height: window.innerHeight,
      card,
      explore: box(document.querySelector("#explore")),
      tilt: box(document.querySelector(".tilt-dock")),
      dock: box(document.querySelector("#controls")),
      search: box(document.querySelector(".search")),
      discover: box(
        document.querySelector("#discover-open") ??
          document.querySelector(".discover-open")
      ),
      surprise: box(document.querySelector(".surprise-me")),
      attribution: box(document.querySelector(".attribution")),
      lead: document.querySelector(".measure-card__lead")?.textContent ?? "",
      routes: [...document.querySelectorAll(".measure-card__route")].map(
        (el) => el.textContent?.replace(/\s+/g, " ").trim() ?? ""
      ),
      distance:
        document.querySelector(".measure-card__distance")?.textContent ?? "",
      flight:
        document.querySelector(".measure-card__flight")?.textContent ?? "",
    };
  });
}

function expectCleanCard(
  framed: Awaited<ReturnType<typeof layout>>,
  phone: boolean
): void {
  expect(framed.card).not.toBeNull();
  if (!framed.card) return;
  expect(framed.card.left).toBeGreaterThanOrEqual(0);
  expect(framed.card.top).toBeGreaterThanOrEqual(0);
  expect(framed.card.right).toBeLessThanOrEqual(framed.width + 1);
  expect(framed.card.bottom).toBeLessThanOrEqual(framed.height + 1);
  expect(overlaps(framed.card, framed.dock)).toBe(false);
  expect(overlaps(framed.card, framed.tilt)).toBe(false);
  expect(overlaps(framed.card, framed.search)).toBe(false);
  expect(overlaps(framed.card, framed.attribution)).toBe(false);
  if (phone) {
    expect(overlaps(framed.card, framed.discover)).toBe(false);
    expect(overlaps(framed.card, framed.surprise)).toBe(false);
    if (framed.dock) {
      expect(framed.card.bottom).toBeLessThanOrEqual(framed.dock.top + 1);
    }
  } else {
    expect(overlaps(framed.card, framed.explore)).toBe(false);
    if (framed.explore) {
      expect(framed.card.top).toBeGreaterThanOrEqual(framed.explore.bottom - 1);
    }
    if (framed.tilt) {
      expect(framed.card.bottom).toBeLessThanOrEqual(framed.tilt.top + 1);
    }
  }
}

async function openMeasure(page: Page): Promise<void> {
  await page.locator(".measure-button").click();
  await expect(page.locator(".measure-ui")).toBeVisible();
  await expect(page.locator(".measure-card__lead")).toHaveText(
    "Tap two spots on the globe, or try a route:"
  );
}

test("Measure opens with sample routes and keeps the card clear", async ({
  page,
}) => {
  test.setTimeout(150_000);

  for (const size of [
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(size);
    await page.goto("/");
    await awaitAppInteractive(page);
    await openMeasure(page);
    const open = await layout(page);
    expect(open.routes).toEqual([
      "New York to London",
      "Tokyo to Los Angeles",
      "Cape Town to Cairo",
    ]);
    expectCleanCard(open, size.width <= 540);

    await page
      .locator(".measure-card__route", { hasText: "New York to London" })
      .click();
    await expect(page.locator(".measure-card__distance")).toContainText("km");
    await expect(page.locator(".measure-card__distance")).toContainText("mi");
    await expect(page.locator(".measure-card__flight")).toContainText(
      "by plane"
    );
    await expect(page.locator(".measure-card__flight")).toContainText("hr");
    await page.waitForTimeout(1800);
    const loaded = await layout(page);
    expect(loaded.distance).toMatch(/km/);
    expect(loaded.flight).toMatch(/hr/);
    expectCleanCard(loaded, size.width <= 540);

    await page.locator(".measure-card__button", { hasText: "Clear" }).click();
    await expect(page.locator(".measure-card__lead")).toHaveText(
      "Tap two spots on the globe, or try a route:"
    );
    await page.locator(".measure-card__button", { hasText: "Close" }).click();
    await expect(page.locator(".measure-ui")).toBeHidden();
  }
});
