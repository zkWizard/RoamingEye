import { expect, test, type Page } from "@playwright/test";
import { awaitAppInteractive, awaitHashSettled } from "./boot";

/**
 * Search results are WGS84. The globe and the share hash are the geocentric
 * angle, about 0.19° closer to the equator at mid-latitudes. These checks
 * read the hash after a fly, which is the camera's globe latitude.
 */

async function aimLat(page: Page, lon: number): Promise<number> {
  const hash = await page.evaluate(() => location.hash);
  const params = new URLSearchParams(hash.slice(1));
  const gotLon = Number(params.get("lon"));
  // Ignore the latitude until the flight has actually reached this place.
  // A great-circle path can cross the target latitude on the way.
  if (!Number.isFinite(gotLon) || Math.abs(gotLon - lon) > 0.02) return NaN;
  return Number(params.get("lat"));
}

test("flying to Paris aims at the city's globe latitude", async ({ page }) => {
  await page.goto("/#do=fly:paris;tilt:60");
  await awaitAppInteractive(page);
  // globeLatitude(48.8581) is about 48.667. The raw geodetic number is the
  // old miss, a few kilometres of farmland north of the city.
  await expect
    .poll(() => aimLat(page, 2.353), { timeout: 20_000 })
    .toBeCloseTo(48.667, 2);
  const hash = await page.evaluate(() => location.hash);
  expect(hash).toMatch(/pitch=/);
});

test("Times Square still aims at Midtown", async ({ page }) => {
  await page.goto("/#do=fly:times+square;tilt:60");
  await awaitAppInteractive(page);
  // One conversion of the WGS84 frame (40.758), not the raw number and not
  // a second pass through the same conversion.
  await expect
    .poll(() => aimLat(page, -73.9855), { timeout: 20_000 })
    .toBeCloseTo(40.568, 2);
});

test("a saved camera link opens on the latitude it stored", async ({
  page,
}) => {
  await page.goto("/#lat=48.85810&lon=2.35300&alt=0.05&pitch=60");
  await awaitAppInteractive(page);
  await awaitHashSettled(page);
  const hash = await page.evaluate(() => location.hash);
  const lat = Number(new URLSearchParams(hash.slice(1)).get("lat"));
  expect(lat).toBeCloseTo(48.8581, 3);
});
