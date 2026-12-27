import { expect, test, type Page } from "@playwright/test";
import { awaitAppInteractive, awaitHashSettled } from "./boot";
import { holdIdleSpin, readLiveCamera } from "./globe";

/**
 * Day and night should open from Discover, explain the clocks in everyday
 * words, keep a city tap wide enough to see the sun line, and put the
 * visitor back on the view they had.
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

async function openDayNight(page: Page): Promise<void> {
  await page.locator("#discover-open").click();
  const item = page.locator('[data-discover="daynight"]');
  await item.scrollIntoViewIfNeeded();
  await item.click();
  await expect(page.locator("#day-night-strip")).toBeVisible({
    timeout: 20_000,
  });
}

async function stripLayout(page: Page) {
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
      strip: box(document.querySelector("#day-night-strip")),
      dock: box(document.querySelector("#controls")),
      explore: box(document.querySelector("#explore")),
      picker: box(document.querySelector("#toolbar")),
      camera: box(document.querySelector(".tilt-dock")),
    };
  });
}

test("Day and night stays off the first script, then opens with plain clocks", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const panelRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("dayNightPanel")) {
      panelRequests.push(request.url());
    }
  });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await awaitAppInteractive(page);
  expect(panelRequests).toEqual([]);

  await openDayNight(page);
  expect(panelRequests.length).toBeGreaterThan(0);

  const strip = page.locator("#day-night-strip");
  await expect(strip).toContainText("Day and night");
  await expect(strip).toContainText(
    "The bright side is day. The dark side is night."
  );
  await expect(strip.locator(".day-night-strip__local")).toContainText(
    "your time"
  );
  await expect(strip.locator(".day-night-strip__utc")).toContainText(
    "world time"
  );
  await expect(strip.locator(".day-night-strip__offset")).toHaveText(
    "Live now"
  );
  await expect(strip.locator(".day-night-strip__play")).toHaveText(
    "Play the day"
  );
  await expect(strip.locator(".day-night-strip__now")).toHaveText(
    "Back to now"
  );
  await expect(strip.locator(".day-night-strip__marks")).toContainText(
    "Midnight"
  );
  await expect(strip.locator(".day-night-strip__marks")).toContainText("Noon");
  await expect(page.locator("#layer-selector")).toContainText(
    "Satellite photo"
  );

  const range = strip.locator(".day-night-strip__range");
  await range.fill("360");
  await expect(strip.locator(".day-night-strip__local")).toContainText(
    "6:00 am your time"
  );
  await expect(range).toHaveAttribute("aria-valuetext", "6:00 am your time");
  await expect(strip.locator(".day-night-strip__offset")).toContainText(
    /later|earlier/
  );
});

test("the sun bar follows your time when world time is different", async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const context = await browser.newContext({
    baseURL: "http://localhost:4173",
    timezoneId: "America/Chicago",
    viewport: { width: 1280, height: 800 },
    serviceWorkers: "block",
    storageState: {
      cookies: [],
      origins: [
        {
          origin: "http://localhost:4173",
          localStorage: [{ name: "roamingeye:stories-welcome", value: "done" }],
        },
      ],
    },
  });
  const page = await context.newPage();
  await page.goto("/");
  await awaitAppInteractive(page);
  await openDayNight(page);

  const strip = page.locator("#day-night-strip");
  const range = strip.locator(".day-night-strip__range");
  const opened = await page.evaluate(() => {
    const local = document.querySelector(
      ".day-night-strip__local"
    )?.textContent;
    const world = document.querySelector(".day-night-strip__utc")?.textContent;
    const bar = document.querySelector(".day-night-strip__range");
    return {
      local,
      world,
      value: bar instanceof HTMLInputElement ? Number(bar.value) : -1,
      hour: new Date().getHours(),
      minute: new Date().getMinutes(),
    };
  });
  expect(opened.local).toContain("your time");
  expect(opened.world).toContain("world time");
  expect(opened.local).not.toBe(
    opened.world?.replace("world time", "your time")
  );
  expect(
    Math.abs(opened.value - (opened.hour * 60 + opened.minute))
  ).toBeLessThan(3);

  await range.fill("720");
  await expect(strip.locator(".day-night-strip__local")).toHaveText(
    "12:00 pm your time"
  );
  await expect(strip.locator(".day-night-strip__utc")).toHaveText(
    "6:00 pm world time"
  );
  await expect(range).toHaveAttribute("aria-valuetext", "12:00 pm your time");
  await context.close();
});

test("a city chip keeps a wide view, and Close returns the earlier picture", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await holdIdleSpin(page);
  await awaitHashSettled(page);
  const before = await readLiveCamera(page);
  await expect(page.locator("#layer-selector")).toContainText("Greenery");

  await openDayNight(page);
  await awaitHashSettled(page);
  await page.locator(".day-night-strip__city").first().click();
  await awaitHashSettled(page);
  const city = await readLiveCamera(page);
  expect(city.distance).toBeGreaterThan(1.4);

  await page.locator(".day-night-strip__close").click();
  await expect(page.locator("#day-night-strip")).toBeHidden();
  await expect
    .poll(
      async () => {
        const now = await readLiveCamera(page);
        return (
          Math.abs(now.lat - before.lat) < 8 &&
          Math.abs(now.lon - before.lon) < 12 &&
          Math.abs(now.distance - before.distance) < 0.45
        );
      },
      { timeout: 20_000 }
    )
    .toBe(true);
  await expect(page.locator("#layer-selector")).toContainText("Greenery");
});

test("the sun strip stays clear of the timeline on a short laptop and phone", async ({
  page,
}) => {
  test.setTimeout(90_000);
  for (const size of [
    { width: 1280, height: 720 },
    { width: 390, height: 844 },
    { width: 360, height: 640 },
  ]) {
    await page.setViewportSize(size);
    await page.goto("/");
    await awaitAppInteractive(page);
    await openDayNight(page);
    if (size.height > 700 || size.width > 540) {
      await expect(page.locator("#day-night-strip")).toContainText(
        "The bright side is day. The dark side is night."
      );
    } else {
      await expect(page.locator("#day-night-strip")).toContainText("your time");
    }
    await expect(page.locator("#layer-selector")).toContainText(
      "Satellite photo"
    );
    await awaitHashSettled(page);
    await page.waitForTimeout(600);
    const layout = await stripLayout(page);
    expect(layout.strip, `${size.width}x${size.height} strip`).not.toBeNull();
    expect(
      layout.explore,
      `${size.width}x${size.height} Explore`
    ).not.toBeNull();
    expect(
      overlaps(layout.strip, layout.dock),
      `${size.width}x${size.height} strip covers the timeline`
    ).toBe(false);
    expect(
      overlaps(layout.strip, layout.explore),
      `${size.width}x${size.height} strip covers Explore`
    ).toBe(false);
    if (size.width <= 540) {
      const label = page.locator("#today-earth-label");
      if (await label.count()) {
        await expect(label).toBeHidden();
      }
      expect(
        layout.camera,
        `${size.width}x${size.height} camera buttons`
      ).not.toBeNull();
      expect(
        overlaps(layout.strip, layout.camera),
        `${size.width}x${size.height} strip covers Whole Earth or Orbit here`
      ).toBe(false);
      const cities = page.locator(".day-night-strip__city");
      const cityCount = await cities.count();
      expect(cityCount).toBeGreaterThan(0);
      const firstCity = await cities.first().boundingBox();
      expect(firstCity, `${size.width}x${size.height} first city`).toBeTruthy();
      expect(firstCity!.x).toBeGreaterThanOrEqual(layout.strip!.left - 1);
      expect(firstCity!.x + firstCity!.width).toBeLessThanOrEqual(
        layout.strip!.right + 1
      );
      if (size.height > 700) {
        for (let i = 0; i < cityCount; i += 1) {
          const box = await cities.nth(i).boundingBox();
          expect(box, `${size.width}x${size.height} city ${i}`).toBeTruthy();
          expect(box!.x).toBeGreaterThanOrEqual(layout.strip!.left - 1);
          expect(box!.x + box!.width).toBeLessThanOrEqual(
            layout.strip!.right + 1
          );
        }
      }
    }
    if (size.width >= 1280) {
      expect(
        overlaps(layout.strip, layout.picker),
        `${size.width}x${size.height} strip covers the view picker`
      ).toBe(false);
    }
  }
});

test("Close on a phone puts the earlier Earth view back", async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await holdIdleSpin(page);
  await awaitHashSettled(page);
  const before = await readLiveCamera(page);
  await expect(page.locator("#layer-selector")).toContainText("Greenery");

  await openDayNight(page);
  await page.locator(".day-night-strip__close").click();
  await expect(page.locator("#day-night-strip")).toBeHidden();
  await expect
    .poll(
      async () => {
        const now = await readLiveCamera(page);
        return (
          Math.abs(now.lat - before.lat) < 8 &&
          Math.abs(now.lon - before.lon) < 12 &&
          Math.abs(now.distance - before.distance) < 0.45
        );
      },
      { timeout: 20_000 }
    )
    .toBe(true);
  await expect(page.locator("#layer-selector")).toContainText("Greenery");
});
