import { expect, test, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * Picture cards for Snow water, Surface water, Snow cover, and Smoke & dust
 * have to open the same clear view as search, and stay there. A visitor's
 * own month or camera stays put.
 */

async function hashParts(page: Page): Promise<{
  hash: string;
  lat: number;
  lon: number;
  alt: number;
}> {
  const hash = await page.evaluate(() => location.hash);
  return {
    hash,
    lat: Number(/lat=([-0-9.]+)/.exec(hash)?.[1]),
    lon: Number(/lon=([-0-9.]+)/.exec(hash)?.[1]),
    alt: Number(/alt=([-0-9.]+)/.exec(hash)?.[1]),
  };
}

async function pickDesktopCard(page: Page, id: string): Promise<void> {
  const more = page.getByRole("button", { name: "More views" });
  if (await more.isVisible()) await more.click();
  const card = page.locator(`.view-card[data-card="${id}"] .view-card__open`);
  await card.scrollIntoViewIfNeeded();
  await card.click();
}

async function pickPhoneCard(page: Page, id: string): Promise<void> {
  await page.locator("#more-button").click();
  await page.locator("#map-overlays-link").click();
  const card = page.locator(`.view-card[data-card="${id}"] .view-card__open`);
  await card.scrollIntoViewIfNeeded();
  await card.click();
  const close = page.getByRole("button", { name: "Close map" });
  if (await close.isVisible().catch(() => false)) await close.click();
}

async function expectHeld(
  page: Page,
  check: (parts: {
    hash: string;
    lat: number;
    lon: number;
    alt: number;
  }) => boolean
): Promise<void> {
  await expect
    .poll(async () => check(await hashParts(page)), { timeout: 20_000 })
    .toBe(true);
  const first = await hashParts(page);
  await page.waitForTimeout(6_000);
  const later = await hashParts(page);
  expect(check(later)).toBe(true);
  expect(Math.abs(later.lon - first.lon)).toBeLessThan(0.6);
}

test("picking Snow water from a picture card opens March over the Rockies and stays", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await pickDesktopCard(page, "snow-water");
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Snow water",
    { timeout: 20_000 }
  );
  await expect(page.locator(".timeline__readout")).toContainText("Mar 2025");
  await expectHeld(page, ({ hash, lat, lon, alt }) => {
    return (
      hash.includes("layer=swe") &&
      hash.includes("t=2025-03") &&
      lat > 42 &&
      lat < 47 &&
      lon < -108 &&
      lon > -113 &&
      alt > 0.95 &&
      alt < 1.15
    );
  });
});

test("a phone pick of Snow water from a picture card opens March over the Rockies", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await pickPhoneCard(page, "snow-water");
  await expect(page.locator(".timeline__readout")).toContainText("Mar 2025");
  await expectHeld(page, ({ hash, lat, lon, alt }) => {
    return (
      hash.includes("layer=swe") &&
      hash.includes("t=2025-03") &&
      lat > 42 &&
      lat < 47 &&
      lon < -108 &&
      lon > -113 &&
      alt > 0.95 &&
      alt < 1.15
    );
  });
});

test("picking Surface water from a picture card opens a clear Lake Michigan view and stays", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await pickDesktopCard(page, "surface-water");
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Surface water",
    { timeout: 20_000 }
  );
  await expect(page.locator(".timeline__readout")).toContainText("Jun 2026");
  await expect(page.locator("body")).not.toContainText("Sharpening this photo");
  await expectHeld(page, ({ hash, lat, lon, alt }) => {
    return (
      hash.includes("layer=water") &&
      lat > 42.5 &&
      lat < 45.5 &&
      lon < -85.5 &&
      lon > -88.5 &&
      alt > 0.4 &&
      alt < 0.7
    );
  });
});

test("a phone pick of Surface water from a picture card stays on a clear lake view", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await pickPhoneCard(page, "surface-water");
  await expect(page.locator(".timeline__readout")).toContainText("Jun 2026");
  await expectHeld(page, ({ hash, lat, lon, alt }) => {
    return (
      hash.includes("layer=water") &&
      lat > 42.5 &&
      lat < 45.5 &&
      lon < -85.5 &&
      lon > -88.5 &&
      alt > 0.4 &&
      alt < 0.7
    );
  });
});

test("picking Snow cover from a picture card still opens the winter snow line", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await pickDesktopCard(page, "snow");
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Snow cover",
    { timeout: 20_000 }
  );
  await expectHeld(page, ({ hash, lat, lon, alt }) => {
    const month = /t=(\d{4})-(\d{2})/.exec(hash);
    const mon = Number(month?.[2]);
    return (
      hash.includes("layer=snow") &&
      (mon === 11 || mon === 12 || (mon >= 1 && mon <= 3)) &&
      lat > 42 &&
      lat < 55 &&
      lon < -80 &&
      lon > -110 &&
      alt > 0.95 &&
      alt < 1.3
    );
  });
});

test("picking Smoke and dust from a picture card still opens the summer dust stream", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await pickDesktopCard(page, "smoke");
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Smoke & dust",
    { timeout: 20_000 }
  );
  await expectHeld(page, ({ hash, lat, lon, alt }) => {
    const month = /t=(\d{4})-(\d{2})/.exec(hash);
    const mon = Number(month?.[2]);
    return (
      hash.includes("layer=aerosol") &&
      mon >= 5 &&
      mon <= 8 &&
      lat > 10 &&
      lat < 28 &&
      lon < -12 &&
      lon > -32 &&
      alt > 0.95 &&
      alt < 1.3
    );
  });
});

test("a phone pick of Smoke and dust from a picture card frames the plume", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await pickPhoneCard(page, "smoke");
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Smoke & dust",
    { timeout: 20_000 }
  );
  await expectHeld(page, ({ hash, lat, lon, alt }) => {
    return (
      hash.includes("layer=aerosol") &&
      lat > 10 &&
      lat < 22 &&
      lon < -20 &&
      lon > -30 &&
      alt > 0.95 &&
      alt < 1.3
    );
  });
});

test("a chosen month stays put when Snow water is picked from a card", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#t=2018-07");
  await awaitAppInteractive(page);
  await expect(page.locator(".timeline__readout")).toContainText("Jul 2018");
  await pickDesktopCard(page, "snow-water");
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Snow water",
    { timeout: 20_000 }
  );
  await expect
    .poll(async () => {
      const text =
        (await page.locator(".timeline__readout").textContent()) ?? "";
      return /2018/.test(text) && /(Jan|Feb|Mar|Nov|Dec) 2018/.test(text);
    })
    .toBe(true);
});

test("a chosen month stays put when Surface water is picked from a card", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#t=2018-07");
  await awaitAppInteractive(page);
  await expect(page.locator(".timeline__readout")).toContainText("Jul 2018");
  await pickDesktopCard(page, "surface-water");
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Surface water",
    { timeout: 20_000 }
  );
  await expect(page.locator(".timeline__readout")).toContainText("Jul 2018");
});

test("a chosen camera stays put when Surface water is picked from a card", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#lat=35.68&lon=139.76&alt=0.40");
  await awaitAppInteractive(page, 60_000);
  await pickDesktopCard(page, "surface-water");
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Surface water",
    { timeout: 20_000 }
  );
  await expect
    .poll(
      async () => {
        const { lat, lon } = await hashParts(page);
        return lat > 34 && lat < 37 && lon > 138 && lon < 142;
      },
      { timeout: 15_000 }
    )
    .toBe(true);
});

test("reloading the default view still lets a guided card fly", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await expect
    .poll(
      async () => (await page.evaluate(() => location.hash)).includes("lat="),
      {
        timeout: 20_000,
      }
    )
    .toBe(true);
  await page.reload();
  await awaitAppInteractive(page);
  await pickDesktopCard(page, "surface-water");
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Surface water",
    { timeout: 20_000 }
  );
  await expect(page.locator(".timeline__readout")).toContainText("Jun 2026");
  await expect
    .poll(
      async () => {
        const { hash, lat, lon, alt } = await hashParts(page);
        return (
          hash.includes("layer=water") &&
          lat > 42.5 &&
          lat < 45.5 &&
          lon < -85.5 &&
          lon > -88.5 &&
          alt > 0.4 &&
          alt < 0.7
        );
      },
      { timeout: 20_000 }
    )
    .toBe(true);
});

test("a month a guided card chose does not stick on the next card", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await pickDesktopCard(page, "snow-water");
  await expect(page.locator(".timeline__readout")).toContainText("Mar 2025");
  await pickDesktopCard(page, "surface-water");
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Surface water",
    { timeout: 20_000 }
  );
  await expect(page.locator(".timeline__readout")).toContainText("Jun 2026");
});

test("a month named in search stays when the next guided card opens", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await page.locator(".search__input").fill("July 2018");
  const row = page.locator(".search__result", { hasText: "July 2018" });
  await expect(row.first()).toBeVisible({ timeout: 10_000 });
  await page.locator(".search__input").press("Enter");
  await expect(page.locator(".timeline__readout")).toContainText("Jul 2018");
  await pickDesktopCard(page, "surface-water");
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Surface water",
    { timeout: 20_000 }
  );
  await expect(page.locator(".timeline__readout")).toContainText("Jul 2018");
});

test("a month the visitor picked on the timeline stays when Surface water opens", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await awaitAppInteractive(page);
  const before = (await page.locator(".timeline__readout").textContent()) ?? "";
  await page.getByRole("button", { name: /Previous month/ }).click();
  await expect
    .poll(
      async () => (await page.locator(".timeline__readout").textContent()) ?? ""
    )
    .not.toBe(before);
  const chosen = (await page.locator(".timeline__readout").textContent()) ?? "";
  await pickDesktopCard(page, "surface-water");
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Surface water",
    { timeout: 20_000 }
  );
  await expect(page.locator(".timeline__readout")).toContainText(chosen.trim());
});
