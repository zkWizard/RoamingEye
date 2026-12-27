import { expect, test, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * My Places should open with Save this view and starter spots, then keep
 * the drawer off Explore, the camera row, search, Surprise me, and the
 * timeline on a laptop and a phone.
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
      places: box(document.querySelector("#my-places")),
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
      copy: document.querySelector("#my-places")?.textContent ?? "",
    };
  });
}

function expectCleanDrawer(
  framed: Awaited<ReturnType<typeof layout>>,
  phone: boolean
): void {
  expect(framed.places).not.toBeNull();
  if (!framed.places) return;
  expect(framed.places.left).toBeGreaterThanOrEqual(0);
  expect(framed.places.top).toBeGreaterThanOrEqual(0);
  expect(framed.places.right).toBeLessThanOrEqual(framed.width + 1);
  expect(framed.places.bottom).toBeLessThanOrEqual(framed.height + 1);
  expect(overlaps(framed.places, framed.dock)).toBe(false);
  expect(overlaps(framed.places, framed.tilt)).toBe(false);
  expect(overlaps(framed.places, framed.search)).toBe(false);
  expect(overlaps(framed.places, framed.attribution)).toBe(false);
  if (phone) {
    expect(overlaps(framed.places, framed.discover)).toBe(false);
    expect(overlaps(framed.places, framed.surprise)).toBe(false);
    expect(overlaps(framed.places, framed.explore)).toBe(false);
  } else {
    expect(overlaps(framed.places, framed.explore)).toBe(false);
    if (framed.explore) {
      expect(framed.places.top).toBeGreaterThanOrEqual(
        framed.explore.bottom - 1
      );
    }
    if (framed.tilt) {
      expect(framed.places.bottom).toBeLessThanOrEqual(framed.tilt.top + 1);
    }
  }
}

test("My Places stays clear and offers starter spots", async ({ page }) => {
  test.setTimeout(150_000);

  for (const size of [
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(size);
    await page.goto("/");
    await awaitAppInteractive(page);
    await page.evaluate(() => {
      localStorage.removeItem("roamingeye:my-places");
    });
    await page.locator("#my-places-button").click();
    await expect(page.locator("#my-places")).toBeVisible();
    await expect(page.locator("[data-save-now]")).toHaveText("Save this view");
    await expect(page.locator(".my-places__empty-copy")).toHaveText(
      "Jump to a starter spot:"
    );
    await expect(page.locator("[data-starter='grand-canyon']")).toBeVisible();
    await expect(
      page.locator("[data-starter='nile-delta-night']")
    ).toBeVisible();
    await expect(page.locator("[data-starter='lake-mead']")).toBeVisible();
    expectCleanDrawer(await layout(page), size.width <= 540);

    await page.locator("[data-save-now]").click();
    await expect(page.locator(".my-places__item")).toHaveCount(1);
    await expect(page.locator("#save-spot-button")).toContainText("Saved!");
    await expect(
      page.locator("#save-spot-button .action-label-wide")
    ).toHaveText("Save spot", { timeout: 2500 });
    await expect(
      page.locator("#save-spot-button .action-label-phone")
    ).toHaveText("Save");
    await expect(page.locator(".my-places__name")).toHaveText(
      "Earth · Greenery"
    );
    await expect(page.locator(".my-places__date")).toHaveText(
      /^(?:[A-Z][a-z]{2}(?: \d{1,2},)? )?\d{4}$/
    );
    await expect(page.locator("[data-copy-spot]")).toHaveText(
      "Copy share link"
    );
    await expect(page.locator("[data-delete-spot]")).toHaveText("Remove");
    expectCleanDrawer(await layout(page), size.width <= 540);

    await page.locator("[data-close-drawer]").click();
    await expect(page.locator("#my-places")).toBeHidden();
  }
});
