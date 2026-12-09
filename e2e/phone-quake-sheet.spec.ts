import { test, expect, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * An earthquake answer used to leave faint dots on the green globe, and the
 * phone sheet covered the lower third. The counted quakes glow, the picture
 * is the plain true-colour Earth, and the phone sheet is one line.
 */

const USGS = "**earthquake.usgs.gov**";

function feature(id: string, lon: number, lat: number, place: string): object {
  return {
    type: "Feature",
    id,
    geometry: { type: "Point", coordinates: [lon, lat, 18] },
    properties: {
      mag: 5.2,
      magType: "mww",
      time: Date.now() - 30 * 60 * 1000,
      place,
      status: "reviewed",
    },
  };
}

const FEED = {
  type: "FeatureCollection",
  features: [
    feature("a", 120.1, -6.2, "10 km S of Padang, Indonesia"),
    feature("b", 122.4, -5.1, "20 km N of Palu, Indonesia"),
    feature("c", 118.6, -7.4, "30 km E of Jakarta, Indonesia"),
    feature("d", -72.1, -33.2, "40 km W of Valparaiso, Chile"),
    feature("e", -122.3, 38.4, "5 km N of Napa, CA"),
  ],
};

async function askQuakes(page: Page): Promise<void> {
  await page.route(USGS, (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(FEED),
    })
  );
  await page.goto("/");
  await awaitAppInteractive(page);
  await page.locator(".search__input").fill("how many earthquakes today");
  await page
    .getByRole("option", { name: /How many earthquakes today/i })
    .click();
  await expect(page.locator(".answer-card__text")).toContainText(
    "earthquakes of magnitude 4.5",
    { timeout: 20_000 }
  );
}

async function sheetBoxes(page: Page) {
  return page.evaluate(() => {
    const box = (el: Element | null) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    };
    const name = document.querySelector(".layer-selector__current");
    const dock = document.querySelector("#controls");
    return {
      name: name?.textContent ?? "",
      truncated: name ? name.scrollWidth > name.clientWidth + 1 : true,
      play: box(document.querySelector(".timeline__play")),
      month: box(document.querySelector(".timeline__readout")),
      keys: box(document.querySelector(".legend__keys")),
      dock: box(dock),
      text: document.querySelector(".answer-card__text")?.textContent ?? "",
    };
  });
}

function separated(
  a: { left: number; right: number; top: number; bottom: number },
  b: { left: number; right: number; top: number; bottom: number }
): boolean {
  return (
    a.right <= b.left + 1 ||
    b.right <= a.left + 1 ||
    a.bottom <= b.top + 1 ||
    b.bottom <= a.top + 1
  );
}

test.describe("phone quake sheet", () => {
  test.use({ hasTouch: true });

  for (const phone of [
    { name: "390x844", width: 390, height: 844 },
    { name: "360x800", width: 360, height: 800 },
  ]) {
    test(`the sheet is one line and the picture is plain at ${phone.name}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: phone.width, height: phone.height });
      await askQuakes(page);
      const sheet = await sheetBoxes(page);
      expect(sheet.name).toBe("Today's Earth");
      expect(sheet.truncated).toBe(false);
      expect(sheet.text).not.toContain("Turn the globe");
      expect(sheet.text).toContain("around Indonesia");
      const dock = page.locator("#controls");
      await expect(dock).toHaveClass(/is-answer-open/);
      await expect(dock).toHaveClass(/is-collapsed/);
      await expect(page.locator(".timeline__track")).toBeHidden();
      await expect(page.locator(".legend__keys")).toBeHidden();
      const height = await dock.evaluate(
        (el) => el.getBoundingClientRect().height
      );
      expect(height).toBeLessThan(88);
      await page.locator("#hud-collapse").click();
      await expect(page.locator(".legend__keys")).toContainText("Quake depth");
      const open = await sheetBoxes(page);
      expect(open.keys && open.dock).toBeTruthy();
      if (open.keys && open.dock) {
        expect(open.keys.right - open.keys.left).toBeGreaterThan(
          (open.dock.right - open.dock.left) * 0.7
        );
      }
      await page.getByRole("button", { name: "Close answer" }).click();
      await expect(page.locator(".layer-selector__current")).toHaveText(
        "Greenery"
      );
      await expect(dock).not.toHaveClass(/is-answer-open/);
      await expect(dock).not.toHaveClass(/is-collapsed/);
    });
  }
});

test("a wide window keeps the dock open on the plain photo", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await askQuakes(page);
  const sheet = await sheetBoxes(page);
  expect(sheet.name).toBe("Today's Earth");
  expect(sheet.truncated).toBe(false);
  expect(sheet.text).not.toContain("Turn the globe");
  expect(sheet.text).toContain("around Indonesia");
  await expect(page.locator("#controls")).not.toHaveClass(/is-answer-open/);
  await expect(page.locator(".legend__keys")).toBeVisible();
  expect(sheet.keys && sheet.month && separated(sheet.keys, sheet.month)).toBe(
    true
  );
  await page.getByRole("button", { name: "Close answer" }).click();
  await expect(page.locator(".layer-selector__current")).toHaveText("Greenery");
});
