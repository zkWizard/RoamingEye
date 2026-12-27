import { expect, test, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * The place card should show live Open-Meteo conditions in everyday words.
 * The forecast is mocked so this stays fast and does not depend on the sky.
 */

const FORECAST = {
  utc_offset_seconds: 32400,
  current: {
    temperature_2m: 20,
    apparent_temperature: 19,
    weather_code: 0,
    wind_speed_10m: 11,
    is_day: 1,
  },
  daily: {
    temperature_2m_max: [22],
    temperature_2m_min: [12],
    sunrise: ["2026-12-27T06:47"],
    sunset: ["2026-12-27T16:32"],
  },
};

async function mockForecast(page: Page): Promise<void> {
  await page.route("**/api.open-meteo.com/**", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(FORECAST),
    })
  );
}

async function openTokyo(page: Page): Promise<void> {
  const input = page.locator(".search__input");
  await input.fill("Tokyo");
  const tokyo = page
    .locator(".search__result-name")
    .filter({ hasText: /^Tokyo$/ });
  await expect(tokyo).toBeVisible({ timeout: 15_000 });
  await tokyo.click();
  const card = page.locator(".searched-place:not(.whats-here)");
  await expect(card).toBeVisible({ timeout: 20_000 });
}

test("a searched place shows live weather on a laptop", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mockForecast(page);
  await page.goto("/");
  await awaitAppInteractive(page);
  await openTokyo(page);
  const weather = page.locator(
    ".searched-place:not(.whats-here) .searched-place__weather"
  );
  await expect(weather).toBeVisible({ timeout: 15_000 });
  await expect(weather).toHaveText("Clear sky, 20°C (68°F), wind 11 km/h");
  await expect(weather).not.toContainText("\u2014");
  const time = page.locator(
    ".searched-place:not(.whats-here) .searched-place__time"
  );
  await expect(time).toBeVisible();
  const actions = page.locator(
    ".searched-place:not(.whats-here) .searched-place__actions"
  );
  await expect(actions).toBeVisible();
  const insights = page.locator("#place-insights");
  if (await insights.evaluate((el) => el.classList.contains("is-open"))) {
    await expect(weather).toBeVisible();
  }
});

test("a searched place shows live weather on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockForecast(page);
  await page.goto("/");
  await awaitAppInteractive(page);
  await openTokyo(page);
  const weather = page.locator(
    ".searched-place:not(.whats-here) .searched-place__weather"
  );
  await expect(weather).toBeVisible({ timeout: 15_000 });
  await expect(weather).toHaveText("Clear sky, 20°C (68°F), wind 11 km/h");
  await expect(page.locator("#place-insights")).not.toHaveClass(/is-open/);
  const today = page.locator(
    ".searched-place:not(.whats-here) .searched-place__today"
  );
  const sun = page.locator(
    ".searched-place:not(.whats-here) .searched-place__sun"
  );
  await expect(today).toBeVisible({ timeout: 15_000 });
  await expect(today).toContainText("12°C");
  await expect(sun).toBeVisible();
  await expect(sun).toContainText("Sun up");
  const card = page.locator(".searched-place:not(.whats-here)");
  const box = await card.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeLessThanOrEqual(390);
  const weatherBox = await weather.boundingBox();
  expect(weatherBox).not.toBeNull();
  expect(weatherBox!.x + weatherBox!.width).toBeLessThanOrEqual(
    box!.x + box!.width + 1
  );
  const insights = page.locator("#place-insights");
  if (await insights.evaluate((el) => el.classList.contains("is-open"))) {
    await expect(weather).toBeVisible();
    const header = await card.boundingBox();
    expect(header).not.toBeNull();
    expect(weatherBox!.y + weatherBox!.height).toBeLessThanOrEqual(
      header!.y + header!.height + 1
    );
  }
});

test("a failed weather lookup leaves the place card quiet", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route("**/api.open-meteo.com/**", (route) => route.abort());
  await page.goto("/");
  await awaitAppInteractive(page);
  await openTokyo(page);
  const card = page.locator(".searched-place:not(.whats-here)");
  await expect(card).toBeVisible();
  await expect(card.locator(".searched-place__name")).toHaveText("Tokyo");
  await expect(card.locator(".searched-place__weather")).toBeHidden({
    timeout: 8_000,
  });
  await expect(page.locator("text=Something went wrong")).toHaveCount(0);
});
