import { test, expect, type Page } from "@playwright/test";
import { awaitAppInteractive, awaitHashSettled } from "./boot";

/**
 * The place-insights subsystem loads as its own chunk on the first search that
 * resolves an area. These specs drive the chunk request into failure, which is
 * what a flaky connection does, and pin what the reader is told and whether the
 * feature ever comes back.
 */

const CHUNK = "**/assets/*laceInsights*";

/**
 * One match with a real polygon: `runPlaceInsights` needs area geometry, so the
 * shared search fixture's bounding-box-only entries close the panel instead of
 * opening it and would hide the very difference these specs measure.
 */
const AREA_MATCH = [
  {
    name: "Quito",
    display_name: "Quito, Pichincha, Ecuador",
    lat: "-0.2295",
    lon: "-78.5243",
    type: "city",
    category: "place",
    boundingbox: ["-0.4", "-0.1", "-78.6", "-78.4"],
    geojson: {
      type: "Polygon",
      coordinates: [
        [
          [-78.6, -0.4],
          [-78.4, -0.4],
          [-78.4, -0.1],
          [-78.6, -0.1],
          [-78.6, -0.4],
        ],
      ],
    },
  },
];

async function stubAreaGeocoder(page: Page): Promise<void> {
  await page.route("**nominatim**", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(AREA_MATCH),
    })
  );
}

async function searchQuito(page: Page): Promise<void> {
  const input = page.locator(".search__input");
  await input.fill("Quito");
  // The shipped city is a point. The area this spec needs comes from the
  // explicit world search, which is the only path that still calls Nominatim.
  const world = page.locator(".search__result--world");
  await expect(world).toBeVisible({ timeout: 15_000 });
  await world.click();
  const match = page.locator(".search__result", { hasText: "Pichincha" });
  await expect(match).toBeVisible({ timeout: 15_000 });
  await match.click();
}

test.use({ viewport: { width: 1280, height: 900 } });

test("a failed place-insights load is worded, and a reload recovers it", async ({
  page,
}) => {
  // Two boots. The reload restores the shared place, which is what opens the
  // panel again, so this no longer fits the default 30s budget on software GL.
  test.setTimeout(120_000);
  // The first failed chunk reloads the tab. Mark that reload as already
  // spent so this check sees the message on the second failure.
  await page.addInitScript(() => {
    sessionStorage.setItem("roamingeye:chunk-reload", "1");
  });
  await stubAreaGeocoder(page);
  let blocked = 0;
  await page.route(CHUNK, (route) => {
    blocked++;
    return route.abort();
  });

  await page.goto("/");
  await awaitAppInteractive(page);
  await searchQuito(page);

  // Premise: the chunk really was requested and really did fail.
  await expect.poll(() => blocked, { timeout: 15_000 }).toBeGreaterThan(0);

  const toast = page.locator(".error-toast");
  await expect(toast).toContainText(
    "Couldn't load place details. Reload the page to try again.",
    { timeout: 15_000 }
  );
  // The reader is not handed a hashed bundle URL.
  await expect(toast).not.toContainText("assets/");
  await expect(page.locator("#place-insights")).toBeHidden();

  // Searching again is not the remedy. The rejected import is held on the
  // page, so the second search reuses it and re-requests nothing — even on a
  // browser that would re-fetch a fresh import() of a failed module.
  // The toast dismisses itself after 8s, and a chart sampling under it keeps
  // the close button moving, so a stability-gated click loses the node and
  // then waits out the whole test. Invoke the handler directly.
  const close = page.locator(".error-toast__close");
  if ((await close.count()) > 0) {
    await close.evaluate((el: HTMLButtonElement) => el.click());
  }
  await page.locator(".search__input").fill("");
  const before = blocked;
  await searchQuito(page);
  await expect(toast).toContainText("Reload the page to try again.", {
    timeout: 15_000,
  });
  expect(blocked).toBe(before);
  await expect(page.locator("#place-insights")).toBeHidden();

  // The remedy the message names does work. The failed search is in the
  // hash, so the fresh page restores that place and loads the chunk itself.
  // That write shares the 400ms camera debounce. A fast run reaches reload
  // while the write is still queued, and the fresh page then has no place
  // to reopen. Wait until the hash has actually taken the place.
  await expect
    .poll(async () => page.evaluate(() => location.hash.includes("place=")), {
      timeout: 10_000,
    })
    .toBe(true);
  await awaitHashSettled(page);
  // Searching again would click through the panel that restore just opened.
  await page.unroute(CHUNK);
  await page.reload();
  await awaitAppInteractive(page, 60_000);
  await expect(page.locator("#place-insights")).toBeVisible({
    timeout: 20_000,
  });
});

test("a place search that loads its chunk shows no error toast", async ({
  page,
}) => {
  await stubAreaGeocoder(page);
  await page.goto("/");
  await awaitAppInteractive(page);
  await searchQuito(page);

  await expect(page.locator("#place-insights")).toBeVisible({
    timeout: 20_000,
  });
  // The panel opening is the report; a toast on the success path would be noise.
  await expect(page.locator(".error-toast")).toHaveText("");
});
