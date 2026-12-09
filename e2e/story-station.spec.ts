import { expect, test, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";
import { openResults } from "./search-fixture";

/**
 * Follow snaps the camera onto the station after every other move.
 * A story has to take that camera, and following during a story has
 * to end the story. A city search uses the same release.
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

/** Canada's smoke summer, the four shots the tour flies. */
const CANADA = [
  { lat: 50, lon: -96 },
  { lat: 54, lon: -90 },
  { lat: 55, lon: -95 },
  { lat: 44, lon: -78 },
];

test.beforeEach(async ({ page }) => {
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
});

test("a story opened while the station is followed frames its own place", async ({
  page,
}) => {
  await page.goto("/");
  await awaitAppInteractive(page);
  await followStation(page);
  await page.locator("#more-button").click();
  await page.locator("#stories-link").click();
  await expect(page.locator(".stories__title")).toHaveText(
    "Canada's smoke summer"
  );
  await expect
    .poll(async () => handoffSettled(page, CANADA), { timeout: 15_000 })
    .toBe(true);
  await expect
    .poll(() => page.evaluate(() => location.hash))
    .toContain("story=canada-smoke-2023");
});

test("following the station ends a story that is playing", async ({ page }) => {
  await page.goto("/#story=canada-smoke-2023");
  await awaitAppInteractive(page);
  await expect(page.locator(".stories__title")).toHaveText(
    "Canada's smoke summer"
  );
  await page.locator("#providers-link").click();
  const station = page.locator(".sources__sat", {
    hasText: "International Space Station",
  });
  await station.locator("summary").click();
  await station.getByRole("button", { name: "Where is it now" }).click();
  await expect(page.locator(".stories__card")).toBeHidden({ timeout: 20_000 });
  await expect(stationCard(page)).toHaveAttribute("data-following", "true");
  await expect
    .poll(() => page.evaluate(() => location.hash), { timeout: 15_000 })
    .toContain("track=25544");
  await expect
    .poll(() => page.evaluate(() => location.hash))
    .not.toContain("story=");
});

test("a city search releases a station follow", async ({ page }) => {
  await page.goto("/");
  await awaitAppInteractive(page);
  await followStation(page);
  await openResults(page);
  await page.locator(".search__result-name", { hasText: "Quito" }).click();
  await expect
    .poll(
      async () => {
        const hidden = await stationCard(page).evaluate(
          (el: HTMLElement) => el.hidden
        );
        const hash = await page.evaluate(() => location.hash);
        const camera = cameraFromHash(hash);
        if (!hidden || hash.includes("track=") || !camera) return false;
        return (
          camera.lat > -3 &&
          camera.lat < 3 &&
          camera.lon > -82 &&
          camera.lon < -74
        );
      },
      { timeout: 15_000 }
    )
    .toBe(true);
});

async function followStation(page: Page): Promise<void> {
  await page.locator(".search__input").fill("where is the space station");
  await page
    .getByRole("option", { name: "ISS Follow the space station" })
    .click();
  await expect(stationCard(page)).toHaveAttribute("data-following", "true", {
    timeout: 20_000,
  });
}

/** The station card. Fires and storms use the same class with no follow. */
function stationCard(page: Page) {
  return page.locator(".entity-card:not(.entity-card--no-follow)");
}

async function handoffSettled(
  page: Page,
  frames: readonly { lat: number; lon: number }[]
): Promise<boolean> {
  const hidden = await stationCard(page).evaluate(
    (el: HTMLElement) => el.hidden
  );
  const hash = await page.evaluate(() => location.hash);
  const camera = cameraFromHash(hash);
  if (!hidden || hash.includes("track=") || !camera) return false;
  return frames.some(
    (frame) =>
      greatCircleMetres(camera.lat, camera.lon, frame.lat, frame.lon) <
      1_500_000
  );
}

function cameraFromHash(hash: string): { lat: number; lon: number } | null {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const lat = Number(params.get("lat"));
  const lon = Number(params.get("lon"));
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return { lat, lon };
}

function greatCircleMetres(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLon = (lon2 - lon1) * toRad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(a)));
}
