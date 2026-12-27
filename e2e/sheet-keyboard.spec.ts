import { test, expect, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * Near here, the selected-thing card, the place card, and the place-numbers
 * panel used to open under the pointer and leave the keyboard where it was.
 * Escape did nothing. A search pick or a click moves focus into the panel,
 * and Escape gives it back. A shared link opens Near here on its own, so
 * focus stays on the page, and Escape still closes the card.
 */

const ISS = {
  OBJECT_NAME: "ISS (ZARYA)",
  OBJECT_ID: "1998-067A",
  EPOCH: "2026-11-21T18:49:58.655424",
  MEAN_MOTION: 15.4953829,
  ECCENTRICITY: 0.0007379,
  INCLINATION: 51.6319,
  RA_OF_ASC_NODE: 240.1895,
  ARG_OF_PERICENTER: 51.3703,
  MEAN_ANOMALY: 15,
  EPHEMERIS_TYPE: 0,
  CLASSIFICATION_TYPE: "U",
  NORAD_CAT_ID: 25544,
  ELEMENT_SET_NO: 999,
  REV_AT_EPOCH: 59618,
  BSTAR: 0.00018759,
  MEAN_MOTION_DOT: 0.00010099,
  MEAN_MOTION_DDOT: 0,
};

function inside(page: Page, selector: string): Promise<boolean> {
  return page.evaluate((sel) => {
    const root = document.querySelector(sel);
    return !!root && root.contains(document.activeElement);
  }, selector);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await awaitAppInteractive(page);
});

test("a shared link opens Near here without moving focus, and Escape closes it", async ({
  page,
}) => {
  // A hash-only goto does not reload, and the camera is read at boot.
  await page.goto("about:blank");
  await page.goto("/#lat=48.8584&lon=2.2945&alt=0.008&pitch=60");
  await awaitAppInteractive(page);
  const panel = page.locator(".near-here");
  await expect(panel).toBeVisible({ timeout: 20_000 });
  const close = panel.locator(".near-here__close");
  await expect(close).not.toBeFocused();
  const where = () =>
    page.evaluate(() => {
      const el = document.activeElement;
      const card = document.querySelector(".near-here");
      if (card?.contains(el)) return "card";
      if (!el || el === document.body) return "page";
      if (el.id === "globe") return "globe";
      return "other";
    });
  const before = await where();
  expect(before, "focus left the page").not.toBe("card");
  expect(before, "focus left the page").not.toBe("other");

  await page.keyboard.press("Escape");

  await expect(panel).toBeHidden();
  expect(await where(), "Escape moved focus").toBe(before);
});

test("a search pick moves place card focus to Close", async ({ page }) => {
  const input = page.locator(".search__input");
  await input.fill("Paris");
  await expect(
    page.locator(".search__result-name", { hasText: /^Paris$/ }).first()
  ).toBeVisible({ timeout: 15_000 });
  await input.press("Enter");

  // The searched place card owns the corner. Near here stays hidden until
  // that card closes, so the keyboard lands on the place card.
  const card = page.locator(".searched-place:not(.whats-here)");
  const close = page.getByRole("button", { name: "Close place card" });
  await expect(card).toBeVisible({ timeout: 20_000 });
  await expect(close).toBeFocused();
  await expect(close).toHaveCSS("border-radius", "999px");

  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  await expect(input).toBeFocused();
});

test("the place panel takes focus and Escape returns it", async ({ page }) => {
  await page.route("**nominatim**", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify([
        {
          name: "Exactville",
          display_name: "Exactville, Example State, Example Country",
          lat: "34.0000",
          lon: "-118.0000",
          type: "city",
          category: "boundary",
          boundingbox: ["33.9", "34.1", "-118.2", "-117.8"],
          geojson: {
            type: "Polygon",
            coordinates: [
              [
                [-118.2, 33.9],
                [-117.8, 33.9],
                [-117.8, 34.1],
                [-118.2, 33.9],
              ],
            ],
          },
        },
      ]),
    })
  );
  await page.route("**photon.komoot.io**", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            geometry: { type: "Point", coordinates: [-118, 34] },
            properties: {
              name: "Exactville",
              state: "Example State",
              country: "Example Country",
              extent: [-118.2, 34.1, -117.8, 33.9],
            },
          },
        ],
      }),
    })
  );

  const input = page.locator(".search__input");
  await input.fill("Exactville");
  await expect(page.locator(".search__result--world")).toBeVisible({
    timeout: 15_000,
  });
  await input.press("Enter");
  await expect(
    page.locator(".search__result", { hasText: "Exactville" })
  ).toBeVisible({ timeout: 15_000 });
  await page.locator(".search__result", { hasText: "Exactville" }).click();

  const insights = page.locator("#place-insights");
  await expect(insights).toHaveClass(/is-open/);
  await expect(insights.locator(".place-insights__close")).toBeFocused();

  await page.keyboard.press("Escape");

  await expect(insights).not.toHaveClass(/is-open/);
  await expect(input).toBeFocused();
});

test("the selected place card takes focus and Escape closes it", async ({
  page,
}) => {
  await page.route("https://celestrak.org/**", async (route) => {
    const group = new URL(route.request().url()).searchParams.get("GROUP");
    const body =
      group === "stations"
        ? [ISS]
        : [{ ...ISS, NORAD_CAT_ID: 99999, OBJECT_NAME: "OTHER" }];
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });

  const input = page.locator(".search__input");
  await input.fill("where is the ISS");
  const row = page.getByRole("option", {
    name: "ISS Follow the space station",
  });
  await expect(row).toBeVisible();
  await row.click();

  const card = page.locator(".entity-card:visible");
  await expect(card).toBeVisible({ timeout: 20_000 });
  await expect(card.locator(".entity-card__close")).toBeFocused();

  await page.keyboard.press("Escape");

  await expect(card).toBeHidden();
  expect(await inside(page, ".entity-card")).toBe(false);
  const home = await page.evaluate(() => {
    const el = document.activeElement;
    return (
      el?.id === "globe" || el?.classList.contains("search__input") === true
    );
  });
  expect(home, "focus left the page").toBe(true);
});

test("opening the station card does not ring Close until Tab", async ({
  page,
}) => {
  await page.route("https://celestrak.org/**", async (route) => {
    const group = new URL(route.request().url()).searchParams.get("GROUP");
    const body =
      group === "stations"
        ? [ISS]
        : [{ ...ISS, NORAD_CAT_ID: 99999, OBJECT_NAME: "OTHER" }];
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });

  const input = page.locator(".search__input");
  await input.click();
  await input.pressSequentially("where is the ISS now", { delay: 20 });
  await expect(
    page.getByRole("option", { name: /Where is the space station now/i })
  ).toBeVisible();
  await input.press("Enter");

  const close = page.locator(".entity-card:visible .entity-card__close");
  await expect(close).toBeVisible({ timeout: 20_000 });
  await expect(close).toBeFocused();
  const opened = await close.evaluate((el) => ({
    focusVisible: el.matches(":focus-visible"),
    outline: getComputedStyle(el).outlineStyle,
  }));
  expect(opened.focusVisible).toBe(false);
  expect(opened.outline).toBe("none");

  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(close).toBeFocused();
  const tabbed = await close.evaluate((el) => ({
    focusVisible: el.matches(":focus-visible"),
    outline: getComputedStyle(el).outlineStyle,
    width: parseFloat(getComputedStyle(el).outlineWidth),
  }));
  expect(tabbed.focusVisible).toBe(true);
  expect(tabbed.outline).not.toBe("none");
  expect(tabbed.width).toBeGreaterThanOrEqual(2);
});
