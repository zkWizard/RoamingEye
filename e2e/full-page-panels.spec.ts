import { expect, test, type Page } from "@playwright/test";
import { chooseFromMoreMenu } from "./actions";
import { awaitAppInteractive } from "./boot";

/**
 * Follow cards and answer cards mount on body. Full-page panels live in
 * #app, so they used to paint underneath those cards. Data sources covered
 * the station card's title and search field, and the same stack hid an
 * answer under the shortcuts sheet.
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

const VIEWS = [
  { name: "a desktop", width: 1440, height: 900 },
  { name: "a phone", width: 390, height: 844 },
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

async function followIss(page: Page, title: string): Promise<void> {
  const input = page.locator(".search__input");
  await input.fill("where is the ISS");
  await page
    .getByRole("option", { name: "ISS Follow the space station" })
    .click();
  await expect(page.locator(".entity-card__title")).toHaveText(title);
  await expect(page.locator(".entity-card__follow")).toHaveText("Following");
}

/** Points on a card that must belong to the open page, not the card. */
async function cardStillOnTop(page: Page, selector: string) {
  return page.evaluate((sel) => {
    const card = document.querySelector(sel);
    if (!card) return ["missing card"];
    const rect = card.getBoundingClientRect();
    if (rect.width < 8 || rect.height < 8) return ["card has no box"];
    const spots = [
      [rect.left + 24, rect.top + 18],
      [rect.left + rect.width / 2, rect.top + rect.height / 2],
    ];
    const problems: string[] = [];
    for (const [x, y] of spots) {
      const hit = document.elementFromPoint(x, y);
      if (hit && card.contains(hit)) {
        problems.push(
          `${Math.round(x)},${Math.round(y)} still hits ${hit.className || hit.tagName}`
        );
      }
    }
    return problems;
  }, selector);
}

for (const view of VIEWS) {
  test(`data sources sits above the station card on ${view.name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: view.width, height: view.height });
    await page.goto("/");
    await awaitAppInteractive(page);
    await followIss(
      page,
      view.width <= 540 ? "ISS" : "International Space Station"
    );
    await chooseFromMoreMenu(page, "#sources-link");
    await expect(page.locator("#providers-page")).toHaveClass(/is-open/);
    await expect(page.locator("#sources-title")).toBeVisible();

    expect(await cardStillOnTop(page, ".entity-card")).toEqual([]);

    const searchHit = await page.evaluate(() => {
      const field = document.querySelector(".sources__search input");
      if (!field) return "missing search";
      const rect = field.getBoundingClientRect();
      const hit = document.elementFromPoint(
        rect.left + 16,
        rect.top + rect.height / 2
      );
      const card = document.querySelector(".entity-card");
      if (hit && card?.contains(hit)) return "search is under the station card";
      return "";
    });
    expect(searchHit).toBe("");

    await page.locator("#providers-page .providers__close").click();
    await expect(page.locator("#providers-page")).not.toHaveClass(/is-open/);
    await expect(page.locator(".entity-card")).toBeVisible();
    await expect(page.locator(".entity-card__follow")).toHaveText("Following");
  });

  test(`the shortcuts sheet sits above an answer card on ${view.name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: view.width, height: view.height });
    await page.goto("/");
    await awaitAppInteractive(page);
    await chooseFromMoreMenu(page, "#shortcuts-link");
    await expect(page.locator("#shortcuts-page")).toHaveClass(/is-open/);
    await page.evaluate(() => {
      const card = document.createElement("aside");
      card.className = "answer-card";
      const text = document.createElement("p");
      text.className = "answer-card__text";
      text.textContent = "Twelve earthquakes today.";
      card.append(text);
      document.body.append(card);
    });
    await expect(page.locator(".answer-card")).toBeVisible();
    expect(await cardStillOnTop(page, ".answer-card")).toEqual([]);
  });
}
