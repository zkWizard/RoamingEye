import { test, expect, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * The 20 year history card should speak in everyday words: a calm wait line,
 * then one summary sentence, with the four readings still on screen.
 */

const AUSTIN = {
  name: "Austin",
  display_name: "Austin, Travis County, Texas, United States",
  lat: "30.2672",
  lon: "-97.7431",
  type: "city",
  category: "place",
  boundingbox: ["30.0987", "30.5169", "-97.9384", "-97.5615"],
  geojson: {
    type: "Polygon",
    coordinates: [
      [
        [-97.9384, 30.0987],
        [-97.5615, 30.0987],
        [-97.5615, 30.5169],
        [-97.9384, 30.5169],
        [-97.9384, 30.0987],
      ],
    ],
  },
};

async function stubAustin(page: Page): Promise<void> {
  await page.route("**nominatim**", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify([AUSTIN]),
    })
  );
}

async function openAustin(page: Page): Promise<void> {
  const input = page.locator(".search__input");
  await input.click();
  await input.fill("Austin");
  const row = page.locator(".search__result", { hasText: "Austin" }).first();
  await expect(row).toBeVisible({ timeout: 20_000 });
  await row.click();
  await expect(page.locator(".searched-place")).toBeVisible({
    timeout: 20_000,
  });
}

async function openHistoryFromPlaceCard(page: Page): Promise<void> {
  const insights = page.locator("#place-insights");
  const button = page.getByRole("button", { name: "See it over time" });
  // A city search can open the history card on its own. Close it so this
  // check follows the place card action a person taps.
  try {
    await expect(insights).toHaveClass(/is-open/, { timeout: 8_000 });
    await insights.locator(".place-insights__close").click({ force: true });
    await expect(insights).not.toHaveClass(/is-open/);
  } catch {
    // The card stayed closed, and the place action opens it.
  }
  await expect(button).toBeVisible({ timeout: 10_000 });
  // Desktop stacking can keep the place card moving, so a normal click
  // waits for the button to sit still.
  await button.click({ force: true });
  await expect(insights).toHaveClass(/is-open/, { timeout: 20_000 });
}

async function layout(page: Page) {
  return page.evaluate(() => {
    const insights = document.querySelector("#place-insights");
    const dock = document.querySelector("#controls");
    const pill = document.querySelector("#close-place");
    const place = document.querySelector(".searched-place:not(.whats-here)");
    const box = (el: Element | null) => {
      if (!(el instanceof HTMLElement) || el.hidden) return null;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return null;
      return {
        top: r.top,
        bottom: r.bottom,
        left: r.left,
        right: r.right,
      };
    };
    const overlaps = (
      a: ReturnType<typeof box>,
      b: ReturnType<typeof box>
    ): boolean =>
      !!a &&
      !!b &&
      !(
        a.right <= b.left ||
        a.left >= b.right ||
        a.bottom <= b.top ||
        a.top >= b.bottom
      );
    const insightBox = box(insights);
    const labels = ["Greenery", "Rainfall", "Soil moisture", "Temperature"];
    const tiles = labels.map((label) => {
      const card = [
        ...document.querySelectorAll("#place-insights .place-card"),
      ].find(
        (el) =>
          el.querySelector(".place-card__label")?.textContent?.trim() === label
      );
      const tileBox = box(card ?? null);
      const clipped =
        !!insightBox &&
        !!tileBox &&
        (tileBox.bottom > insightBox.bottom + 1 ||
          tileBox.top < insightBox.top - 1 ||
          tileBox.right > insightBox.right + 1 ||
          tileBox.left < insightBox.left - 1);
      return { label, tileBox, clipped };
    });
    return {
      takeaway:
        document.querySelector(".place-insights__takeaway")?.textContent ?? "",
      sampling: (insights?.textContent ?? "").includes("Sampling"),
      tiles,
      insightsDock: overlaps(insightBox, box(dock)),
      insightsPill: overlaps(insightBox, box(pill)),
      insightsPlace: overlaps(insightBox, box(place)),
      insightBox,
      pill: box(pill),
      dock: box(dock),
    };
  });
}

for (const view of [
  { name: "phone", width: 390, height: 844 },
  { name: "desktop", width: 1440, height: 900 },
]) {
  test(`history card stays plain and unclipped on ${view.name}`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: view.width, height: view.height });
    await stubAustin(page);
    await page.goto("/");
    await awaitAppInteractive(page);
    await openAustin(page);
    await openHistoryFromPlaceCard(page);

    // Close-up drawing under SwiftShader can stall later page calls. Pause
    // after the card is open; the yearly readings still load.
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", {
        configurable: true,
        get: () => true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });

    const insights = page.locator("#place-insights");
    await expect(insights.locator(".place-insights__takeaway")).toBeVisible();
    await expect(insights).not.toContainText("Sampling");
    await expect(
      insights.locator(".place-card__label", { hasText: "Greenery" })
    ).toBeVisible();
    await expect(
      insights.locator(".place-card__label", { hasText: "Rainfall" })
    ).toBeVisible();
    await expect(
      insights.locator(".place-card__label", { hasText: "Soil moisture" })
    ).toBeVisible();
    await expect(
      insights.locator(".place-card__label", { hasText: "Temperature" })
    ).toBeVisible();

    await expect
      .poll(
        async () =>
          (await insights.locator(".place-insights__takeaway").textContent()) ??
          "",
        { timeout: 90_000 }
      )
      .toMatch(/Over \d+ years:|Mostly steady over/);

    const report = await layout(page);
    expect(report.sampling).toBe(false);
    expect(report.takeaway).not.toContain("\u2014");
    expect(report.tiles.every((tile) => tile.tileBox && !tile.clipped)).toBe(
      true
    );
    expect(report.insightsDock).toBe(false);
    expect(report.insightsPill).toBe(false);
    if (view.name === "phone") {
      expect(report.insightsPlace).toBe(false);
    }
  });
}
