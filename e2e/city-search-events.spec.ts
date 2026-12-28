import { expect, test, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * A city search should list the city, not a fire whose incident title
 * borrowed that name. A fire search still finds the fire, in plain words.
 * On a phone the open list stays clear of the camera buttons.
 */

const AUSTIN = {
  name: "Austin",
  display_name: "Austin, Travis County, Texas, United States",
  lat: "30.2672",
  lon: "-97.7431",
  type: "city",
  category: "place",
  boundingbox: ["30.0987", "30.5169", "-97.9384", "-97.5615"],
};

async function stubAustin(page: Page): Promise<void> {
  await page.route("**nominatim**", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify([AUSTIN]),
    })
  );
}

async function searchFor(page: Page, query: string): Promise<void> {
  const input = page.locator(".search__input");
  await input.click();
  await input.fill(query);
}

test("typing Austin lists the Texas city and no Oregon wildfire", async ({
  page,
}) => {
  await stubAustin(page);
  await page.goto("/");
  await awaitAppInteractive(page);
  await searchFor(page, "Austin");
  await expect(
    page.locator(".search__result-name", { hasText: /^Austin$/ })
  ).toBeVisible({ timeout: 15_000 });
  await expect(page.locator(".search__results")).toContainText("Texas");
  await expect(
    page.locator(".search__group", { hasText: "Events" })
  ).toHaveCount(0);
  await expect(page.locator(".search__results")).not.toContainText("Wildfire");
  await expect(page.locator(".search__results")).not.toContainText("Clackamas");
});

test("searching for an Austin wildfire still finds the Oregon fire", async ({
  page,
}) => {
  await page.route("**nominatim**", (route) =>
    route.fulfill({ contentType: "application/json", body: "[]" })
  );
  await page.goto("/");
  await awaitAppInteractive(page);
  await searchFor(page, "Austin wildfire");
  const row = page.locator(".search__result", {
    hasText: "Austin wildfire, Clackamas County, Oregon",
  });
  await expect(row.first()).toBeVisible({ timeout: 15_000 });
  await expect(row.first().locator(".search__result-sub")).toContainText(
    "Wildfire"
  );
  await expect(page.locator(".search__results")).not.toContainText("AUSTIN");
  await expect(page.locator(".search__results")).not.toContainText("Non-Stat");
});

test("searching for fires lists wildfires in plain words", async ({ page }) => {
  await page.route("**nominatim**", (route) =>
    route.fulfill({ contentType: "application/json", body: "[]" })
  );
  await page.goto("/");
  await awaitAppInteractive(page);
  await searchFor(page, "fires");
  await expect(
    page.locator(".search__group", { hasText: "Events" })
  ).toBeVisible({ timeout: 15_000 });
  const rows = await page.locator(".search__result").allTextContents();
  expect(rows.some((row) => /wildfire|fires in/i.test(row))).toBe(true);
  expect(rows.join(" ")).not.toMatch(/\bAUSTIN\b/);
  expect(rows.join(" ")).not.toMatch(/Non-Stat/);
});

for (const phone of [
  { name: "390x844", width: 390, height: 844 },
  { name: "360x640", width: 360, height: 640 },
]) {
  test(`phone Austin list stays readable at ${phone.name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: phone.width, height: phone.height });
    await stubAustin(page);
    await page.goto("/");
    await awaitAppInteractive(page);
    await searchFor(page, "Austin");
    await expect(
      page.locator(".search__result-name", { hasText: /^Austin$/ })
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.locator(".tilt-dock")).toBeHidden();
    const dockDisplay = await page
      .locator(".tilt-dock")
      .evaluate((dock) => getComputedStyle(dock).display);
    expect(dockDisplay).not.toBe("none");
    await expect(page.locator(".search__results")).not.toContainText(
      "Clackamas"
    );

    const covered = await page.evaluate(() => {
      const rows = [...document.querySelectorAll(".search__result")];
      return rows.some((row) => {
        if (!(row instanceof HTMLElement)) return false;
        const rect = row.getBoundingClientRect();
        const hit = document.elementFromPoint(
          rect.left + Math.min(28, rect.width / 2),
          rect.top + rect.height / 2
        );
        return !hit || !hit.closest(".search");
      });
    });
    expect(covered).toBe(false);

    await page.locator(".search__input").press("Escape");
    await expect(page.locator(".tilt-dock__compass")).toBeVisible();
  });
}
