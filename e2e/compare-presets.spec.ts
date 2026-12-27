import { expect, test, type Page } from "@playwright/test";
import { chooseFromMoreMenu } from "./actions";
import { awaitAppInteractive } from "./boot";

/**
 * Compare should open on one-tap city pairs, then fill both places, fly the
 * globe, and print an everyday takeaway. Nominatim, ERA5, and the GIBS
 * freshness probe are stubbed so the month and the rain totals stay put.
 */

function stubPlace(
  name: string,
  lat: string,
  lon: string,
  box: [string, string, string, string]
) {
  return {
    name,
    display_name: name,
    lat,
    lon,
    type: "administrative",
    category: "boundary",
    boundingbox: box,
  };
}

const PLACES: Record<
  string,
  { lat: string; lon: string; box: [string, string, string, string] }
> = {
  houston: {
    lat: "29.76",
    lon: "-95.37",
    box: ["29.52", "30.11", "-95.82", "-95.01"],
  },
  austin: {
    lat: "30.27",
    lon: "-97.74",
    box: ["30.10", "30.52", "-97.94", "-97.57"],
  },
};

function placeFor(url: string) {
  const text = decodeURIComponent(url).replace(/\+/g, " ").toLowerCase();
  const key =
    Object.keys(PLACES).find((name) => text.includes(name)) ?? "houston";
  const found = PLACES[key] ?? PLACES.houston;
  const name = key[0].toUpperCase() + key.slice(1);
  return stubPlace(name, found.lat, found.lon, found.box);
}

function eachUtcDay(start: string, end: string): string[] {
  const days: string[] = [];
  const cursor = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  while (cursor.getTime() <= last.getTime() && days.length < 800) {
    days.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

async function installStubs(page: Page): Promise<void> {
  await page.route("**nominatim**", (route) => {
    const found = placeFor(route.request().url());
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify([found]),
    });
  });
  await page.route("**DescribeDomains**", (route) => {
    const layer =
      new URL(route.request().url()).searchParams.get("LAYER") ?? "";
    const end =
      layer.includes("GLDAS") || layer.includes("IMERG")
        ? "2026-06-01"
        : "2026-07-01";
    return route.fulfill({
      contentType: "text/xml",
      body: `<Domain>2000-01-01/${end}/P1M</Domain>`,
    });
  });
  await page.route("**/archive-api.open-meteo.com/**", (route) => {
    const url = new URL(route.request().url());
    const lat = Number(url.searchParams.get("latitude"));
    const start = url.searchParams.get("start_date") ?? "2026-06-01";
    const end = url.searchParams.get("end_date") ?? "2026-06-30";
    const days = eachUtcDay(start, end);
    const rain = lat > 30.1 ? 0.4 : 6;
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        daily: {
          time: days,
          precipitation_sum: days.map(() => rain),
          temperature_2m_mean: days.map(() => 28),
        },
      }),
    });
  });
}

interface Box {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

async function layout(page: Page, cardSelector: string) {
  return page.evaluate((selector) => {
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
    const overlaps = (a: Box | null, b: Box | null): boolean =>
      !!a &&
      !!b &&
      !(
        a.right <= b.left + 1 ||
        a.left >= b.right - 1 ||
        a.bottom <= b.top + 1 ||
        a.top >= b.bottom - 1
      );
    const card = box(document.querySelector(selector));
    const dock = box(document.querySelector("#controls"));
    const rail = box(document.querySelector(".tilt-dock"));
    const chips = [...document.querySelectorAll(".compare-places__preset")].map(
      (el) => {
        const chip = box(el);
        const clipped =
          !!card &&
          !!chip &&
          (chip.bottom > card.bottom + 1 ||
            chip.top < card.top - 1 ||
            chip.right > card.right + 1 ||
            chip.left < card.left - 1);
        return { chip, clipped };
      }
    );
    const goBtn = box(document.querySelector(".compare-places__go"));
    const switchEl = document.querySelector(".place-compare__switch");
    const switchBtn = box(switchEl);
    const switchHit =
      switchEl instanceof HTMLElement && switchBtn
        ? document.elementFromPoint(
            (switchBtn.left + switchBtn.right) / 2,
            (switchBtn.top + switchBtn.bottom) / 2
          )
        : null;
    const pins = [...document.querySelectorAll(".compare-pin")].map((el) => {
      const r = el.getBoundingClientRect();
      return {
        x: r.x + r.width / 2,
        y: r.y + r.height / 2,
        bottom: r.bottom,
      };
    });
    return {
      width: window.innerWidth,
      height: window.innerHeight,
      card,
      dock,
      rail,
      chips,
      switchBtn,
      pins,
      goClipped:
        !!card &&
        !!goBtn &&
        (goBtn.bottom > card.bottom + 1 || goBtn.top < card.top - 1),
      switchClipped:
        !!card &&
        !!switchBtn &&
        (switchBtn.bottom > card.bottom + 1 || switchBtn.top < card.top - 1),
      switchCovered:
        !!switchEl &&
        !!switchHit &&
        switchHit !== switchEl &&
        !switchEl.contains(switchHit),
      overlapsDock: overlaps(card, dock),
      overlapsRail: overlaps(card, rail),
    };
  }, cardSelector);
}

function expectCleanBox(card: Box | null, width: number, height: number): void {
  expect(card).not.toBeNull();
  if (!card) return;
  expect(card.left).toBeGreaterThanOrEqual(0);
  expect(card.top).toBeGreaterThanOrEqual(0);
  expect(card.right).toBeLessThanOrEqual(width + 1);
  expect(card.bottom).toBeLessThanOrEqual(height + 1);
}

async function openComparePicker(page: Page): Promise<void> {
  await chooseFromMoreMenu(page, "#compare-places-link");
  await expect(page.locator(".compare-places.is-open")).toBeVisible();
  await expect(
    page.locator(".compare-places__preset", { hasText: "Houston vs Austin" })
  ).toBeVisible();
}

async function expectPickerLayout(page: Page): Promise<void> {
  const framed = await layout(page, ".compare-places.is-open");
  expectCleanBox(framed.card, framed.width, framed.height);
  expect(framed.overlapsDock).toBe(false);
  expect(framed.overlapsRail).toBe(false);
  expect(framed.chips).toHaveLength(4);
  for (const chip of framed.chips) {
    expect(chip.clipped).toBe(false);
  }
  expect(framed.goClipped).toBe(false);
}

async function pinsOnScreen(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const pins = [...document.querySelectorAll(".compare-pin")];
    if (pins.length < 2) return false;
    return pins.every((el) => {
      const r = el.getBoundingClientRect();
      return (
        r.width > 8 &&
        r.left >= 0 &&
        r.right <= window.innerWidth &&
        r.top >= 0 &&
        r.bottom <= window.innerHeight
      );
    });
  });
}

async function expectLoadedLayout(page: Page): Promise<void> {
  const framed = await layout(page, ".place-compare.is-open");
  expectCleanBox(framed.card, framed.width, framed.height);
  expect(framed.overlapsDock).toBe(false);
  expect(framed.overlapsRail).toBe(false);
  expect(framed.switchClipped).toBe(false);
  expect(framed.switchCovered).toBe(false);
  expect(framed.pins).toHaveLength(2);
  if (framed.width <= 540 && framed.card) {
    for (const pin of framed.pins) {
      expect(pin.y).toBeGreaterThan(0);
      expect(pin.y).toBeLessThan(framed.card.top);
    }
  }
}

test("a one-tap pair fills Compare and keeps the card clear", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await installStubs(page);
  await page.goto("/");
  await awaitAppInteractive(page);
  await openComparePicker(page);
  await expect(page.locator(".compare-places__status")).toContainText(
    "Tap a pair"
  );
  await expectPickerLayout(page);

  await page
    .locator(".compare-places__preset", { hasText: "Houston vs Austin" })
    .click();
  const panel = page.locator(".place-compare.is-open");
  await expect(panel).toBeVisible({ timeout: 20_000 });
  await expect(panel.locator(".place-compare__name").nth(0)).toContainText(
    "Houston"
  );
  await expect(panel.locator(".place-compare__name").nth(1)).toContainText(
    "Austin"
  );
  await expect(panel.locator(".place-compare__sentence")).toContainText(
    "more rain than Austin",
    { timeout: 20_000 }
  );
  await expect(panel.locator(".place-compare__sentence")).toContainText("mm");
  await expect(panel.locator(".place-compare__sentence")).toContainText("in");
  await expect(panel.locator(".place-compare__primary").nth(0)).toContainText(
    "180 mm"
  );
  await expect(panel.locator(".place-compare__secondary").nth(0)).toContainText(
    "in"
  );
  await expect(page.locator(".compare-pin--a")).toBeVisible();
  await expect(page.locator(".compare-pin--b")).toBeVisible();
  await expect
    .poll(async () => pinsOnScreen(page), { timeout: 30_000 })
    .toBe(true);
  await expectLoadedLayout(page);
  // The idle turn waits about three seconds, then used to carry both pins away.
  await page.waitForTimeout(3600);
  expect(await pinsOnScreen(page)).toBe(true);

  await page.setViewportSize({ width: 1280, height: 800 });
  await expectLoadedLayout(page);

  await panel.locator(".place-compare__switch").click();
  await expect(page.locator(".compare-places.is-open")).toBeVisible();
  await expect(
    page.locator(".compare-places__preset", { hasText: "Miami vs Reykjavik" })
  ).toBeVisible();
  await expectPickerLayout(page);
});

test("phone Compare presets and the loaded card stay clear of the dock", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await installStubs(page);
  await page.goto("/");
  await awaitAppInteractive(page);
  await openComparePicker(page);
  await expectPickerLayout(page);

  await page
    .locator(".compare-places__preset", { hasText: "Houston vs Austin" })
    .click();
  const panel = page.locator(".place-compare.is-open");
  await expect(panel).toBeVisible({ timeout: 20_000 });
  await expect(panel.locator(".place-compare__name").nth(0)).toContainText(
    "Houston"
  );
  await expect(panel.locator(".place-compare__name").nth(1)).toContainText(
    "Austin"
  );
  await expect(panel.locator(".place-compare__sentence")).toContainText(
    "more rain than Austin",
    { timeout: 20_000 }
  );
  await expect(panel.locator(".place-compare__sentence")).toContainText("mm");
  await expect(panel.locator(".place-compare__sentence")).toContainText("in");
  await expect(page.locator(".compare-pin--a")).toBeVisible();
  await expect(page.locator(".compare-pin--b")).toBeVisible();
  await expect(panel.locator(".place-compare__switch")).toBeVisible();
  await expect
    .poll(async () => pinsOnScreen(page), { timeout: 30_000 })
    .toBe(true);
  await expectLoadedLayout(page);
});
