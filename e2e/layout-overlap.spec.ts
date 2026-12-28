import { test, expect, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * Live QA layout: Draw region stays usable after a close-up, the phone
 * camera buttons stay reachable, a named sample shows its name once, and
 * the close place label stays off the rain dock.
 */

async function overlapArea(
  page: Page,
  aSel: string,
  bSel: string
): Promise<number> {
  return page.evaluate(
    ([a, b]) => {
      const box = (sel: string) => {
        const el = document.querySelector(sel);
        if (!(el instanceof HTMLElement) || el.hidden) return null;
        const style = getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden") {
          return null;
        }
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) return null;
        return r;
      };
      const left = box(a);
      const right = box(b);
      if (!left || !right) return 0;
      const x = Math.max(
        0,
        Math.min(left.right, right.right) - Math.max(left.left, right.left)
      );
      const y = Math.max(
        0,
        Math.min(left.bottom, right.bottom) - Math.max(left.top, right.top)
      );
      return Math.round(x) * Math.round(y);
    },
    [aSel, bSel] as const
  );
}

async function openDraw(page: Page, phone: boolean): Promise<void> {
  const draw = page.locator(".draw-button");
  if (phone && !(await draw.isVisible())) {
    await page.locator("#more-button").click();
  }
  await draw.click();
}

async function pickAmazonAndCloseUp(page: Page, phone: boolean): Promise<void> {
  await page
    .getByRole("button", { name: "Use the Amazon rainforest sample area" })
    .click();
  await expect(page.locator("#probe-panel")).toHaveClass(/is-open/, {
    timeout: 20_000,
  });
  if (phone) {
    const seeChart = page.getByRole("button", { name: "See the chart" });
    if (await seeChart.isVisible()) await seeChart.click();
  }
  await page.getByRole("button", { name: "See this area close up" }).click();
  await expect(page.locator("#study-chip")).toHaveClass(/is-visible/, {
    timeout: 20_000,
  });
  // A close-up keeps Near here as a chip. Wait until that chip is actually
  // open, so a later hide check cannot pass before Near here has appeared.
  await expect(page.locator(".near-here.is-chip")).toBeVisible({
    timeout: 20_000,
  });
  await page.locator(".study-chip__close").click();
  await expect(page.locator("#study-chip")).not.toHaveClass(/is-visible/);
}

/** Wait until Near here has opened as a full card in the DOM. */
async function waitForNearHereCard(page: Page): Promise<void> {
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const el = document.querySelector(".near-here");
          return (
            el instanceof HTMLElement &&
            !el.hidden &&
            !el.classList.contains("is-chip")
          );
        }),
      { timeout: 20_000 }
    )
    .toBe(true);
}

async function nearHerePainted(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const el = document.querySelector(".near-here");
    if (!(el instanceof HTMLElement) || el.hidden) return false;
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") return false;
    const box = el.getBoundingClientRect();
    return box.width > 2 && box.height > 2;
  });
}

test.describe("layout overlap", () => {
  test("desktop Draw region stays usable after leaving a close-up", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await awaitAppInteractive(page);
    await openDraw(page, false);
    await pickAmazonAndCloseUp(page, false);
    await expect(page.locator("#probe-panel")).toHaveClass(/is-open/);
    await waitForNearHereCard(page);
    expect(await nearHerePainted(page)).toBe(false);
    expect(await overlapArea(page, ".near-here", "#probe-panel")).toBe(0);
    const closeUp = page.getByRole("button", {
      name: "See this area close up",
    });
    await expect(closeUp).toBeVisible();
    await expect(closeUp).toBeEnabled();
    const hit = await page.evaluate(() => {
      const button = [...document.querySelectorAll("#probe-panel button")].find(
        (el) => el.textContent === "See this area close up"
      );
      if (!(button instanceof HTMLElement)) return false;
      const box = button.getBoundingClientRect();
      const top = document.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2
      );
      return top === button || button.contains(top);
    });
    expect(hit).toBe(true);
  });

  test("phone Draw region stays usable after leaving a close-up", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await awaitAppInteractive(page);
    await openDraw(page, true);
    const card = page.locator(".draw-banner");
    const explore = page.locator("#explore");
    await expect(card).toBeVisible();
    const cardBox = await card.boundingBox();
    const exploreBox = await explore.boundingBox();
    expect(cardBox && exploreBox).toBeTruthy();
    expect(cardBox!.y).toBeGreaterThanOrEqual(
      exploreBox!.y + exploreBox!.height - 1
    );
    await pickAmazonAndCloseUp(page, true);
    await expect(page.locator("#probe-panel")).toHaveClass(/is-open/);
    await waitForNearHereCard(page);
    expect(await nearHerePainted(page)).toBe(false);
    await expect(page.locator("#close-place")).toBeHidden();
    expect(await overlapArea(page, ".near-here", "#probe-panel")).toBe(0);
    expect(await overlapArea(page, "#close-place", "#probe-panel")).toBe(0);
    const again = page.getByRole("button", { name: "Draw again" });
    await expect(again).toBeVisible();
    const hit = await page.evaluate(() => {
      const button = document.querySelector(".probe__region-again");
      if (!(button instanceof HTMLElement)) return false;
      const box = button.getBoundingClientRect();
      const top = document.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2
      );
      return top === button || button.contains(top);
    });
    expect(hit).toBe(true);
    // Open the dock so a folded legend is not mistaken for the Near here rule.
    const collapsed = await page
      .locator("#controls")
      .evaluate((el) => el.classList.contains("is-collapsed"));
    if (collapsed) await page.locator(".controls__collapse").click();
    await expect(page.locator("#controls")).not.toHaveClass(/is-collapsed/);
    await expect(page.locator("#legend")).toBeVisible();
  });

  test("phone Draw chart shows a named sample once", async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await awaitAppInteractive(page);
    await openDraw(page, true);
    await page
      .getByRole("button", { name: "Use the Amazon rainforest sample area" })
      .click();
    await expect(page.locator("#probe-panel")).toHaveClass(/is-open/, {
      timeout: 20_000,
    });
    const seeChart = page.getByRole("button", { name: "See the chart" });
    if (await seeChart.isVisible()) await seeChart.click();
    const names = await page.evaluate(() => {
      const visible = (el: Element | null) => {
        if (!(el instanceof HTMLElement) || el.hidden) return false;
        const style = getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden") {
          return false;
        }
        const box = el.getBoundingClientRect();
        return box.width > 2 && box.height > 2;
      };
      const subtitle = document.querySelector(".probe__subtitle");
      const place = document.querySelector(".probe__region-place");
      return {
        subtitle: visible(subtitle) ? (subtitle?.textContent ?? "") : "",
        place: visible(place) ? (place?.textContent ?? "") : "",
      };
    });
    const shown = [names.subtitle, names.place].filter(
      (text) => text.trim() === "Amazon rainforest"
    );
    expect(shown).toHaveLength(1);
  });

  test("phone Austin card leaves the N button tappable", async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 390, height: 844 });
    // The tall card is the one with today's range and sunrise. Pin that
    // forecast so a slow lookup cannot hide a clipped action row.
    await page.route("**/api.open-meteo.com/**", (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          utc_offset_seconds: -21600,
          current: {
            temperature_2m: 7,
            apparent_temperature: 6,
            weather_code: 0,
            wind_speed_10m: 11,
            is_day: 1,
          },
          daily: {
            temperature_2m_max: [17],
            temperature_2m_min: [6],
            sunrise: ["2026-12-27T07:26"],
            sunset: ["2026-12-27T17:38"],
          },
        }),
      })
    );
    await page.goto("/");
    await awaitAppInteractive(page);
    await page.locator(".search__input").fill("Austin");
    await page
      .locator(".search__result-name")
      .filter({ hasText: /^Austin$/ })
      .click();
    await expect(page.locator(".searched-place:not(.whats-here)")).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.locator("#close-place")).toBeVisible({ timeout: 25_000 });
    await expect(page.locator(".tilt-dock__compass")).toBeVisible();
    // The forecast and facts lines make the card taller. Wait for them so a
    // short first paint cannot hide a clipped action row.
    await expect(page.locator(".searched-place__today")).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.locator(".searched-place__sun")).toBeVisible();
    await expect(page.locator(".searched-place__facts")).toBeVisible({
      timeout: 20_000,
    });
    const actionsInside = await page.evaluate(() => {
      const card = document.querySelector(".searched-place:not(.whats-here)");
      if (!(card instanceof HTMLElement) || card.hidden) return false;
      const box = card.getBoundingClientRect();
      const buttons = [
        ...card.querySelectorAll<HTMLElement>(".searched-place__action"),
      ];
      if (buttons.length < 3) return false;
      return buttons.every((button) => {
        if (button.hidden) return false;
        const rect = button.getBoundingClientRect();
        return (
          rect.width > 2 &&
          rect.height > 2 &&
          rect.top >= box.top - 0.5 &&
          rect.bottom <= box.bottom + 0.5 &&
          rect.left >= box.left - 0.5 &&
          rect.right <= box.right + 0.5
        );
      });
    });
    expect(actionsInside).toBe(true);
    expect(
      await overlapArea(
        page,
        ".searched-place:not(.whats-here)",
        ".tilt-dock__compass"
      )
    ).toBe(0);
    expect(await overlapArea(page, ".tilt-dock", "#controls")).toBe(0);
    expect(await overlapArea(page, ".corner-stack", "#close-place")).toBe(0);
    expect(await overlapArea(page, ".data-delay-stack", "#close-place")).toBe(
      0
    );
    const hit = await page.evaluate(() => {
      const button = document.querySelector(".tilt-dock__compass");
      if (!(button instanceof HTMLElement)) return false;
      const box = button.getBoundingClientRect();
      const top = document.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2
      );
      return top === button || button.contains(top);
    });
    expect(hit).toBe(true);
  });

  test("phone rain wonder card stays clear of the camera stack", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/#wonder=pacific-northwest-rain");
    await awaitAppInteractive(page);
    await expect(page.locator(".wonder-card")).toBeVisible({ timeout: 30_000 });
    await expect
      .poll(async () => {
        return page.evaluate(() => {
          const card = document.querySelector(".wonder-card");
          const tilt = document.querySelector(".tilt-dock");
          if (
            !(card instanceof HTMLElement) ||
            !(tilt instanceof HTMLElement)
          ) {
            return -1;
          }
          return Math.round(
            tilt.getBoundingClientRect().top -
              card.getBoundingClientRect().bottom
          );
        });
      })
      .toBeGreaterThanOrEqual(8);
    expect(await overlapArea(page, ".wonder-card", ".tilt-dock")).toBe(0);
  });

  test("desktop rain wonder keeps the place label off the timeline", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/#wonder=pacific-northwest-rain");
    await awaitAppInteractive(page);
    await expect(page.locator(".wonder-card")).toBeVisible({ timeout: 30_000 });
    await expect(page.locator("#close-place")).toBeVisible({ timeout: 20_000 });
    expect(await overlapArea(page, "#close-place", "#controls")).toBe(0);
    expect(await overlapArea(page, "#close-place", ".overlay--bottom")).toBe(0);
    const gap = await page.evaluate(() => {
      const label = document.querySelector("#close-place");
      const dock = document.querySelector("#controls");
      if (!(label instanceof HTMLElement) || !(dock instanceof HTMLElement)) {
        return -1;
      }
      return Math.round(
        dock.getBoundingClientRect().top - label.getBoundingClientRect().bottom
      );
    });
    expect(gap).toBeGreaterThanOrEqual(0);
    await page.evaluate(() => {
      const fail = document.querySelector(".imagery-fail");
      if (fail instanceof HTMLElement) fail.hidden = false;
    });
    await expect(page.locator(".imagery-fail")).toBeVisible();
    expect(await overlapArea(page, ".imagery-fail", "#close-place")).toBe(0);
    const failClear = await page.evaluate(() => {
      const fail = document.querySelector(".imagery-fail");
      const label = document.querySelector("#close-place");
      if (!(fail instanceof HTMLElement) || !(label instanceof HTMLElement)) {
        return -1;
      }
      return Math.round(
        label.getBoundingClientRect().top - fail.getBoundingClientRect().bottom
      );
    });
    expect(failClear).toBeGreaterThanOrEqual(0);
    const hint = page.locator(".focus-hint");
    const sawHint = await hint
      .waitFor({ state: "visible", timeout: 8_000 })
      .then(() => true)
      .catch(() => false);
    if (sawHint) {
      expect(await overlapArea(page, ".focus-hint", "#controls")).toBe(0);
      expect(await overlapArea(page, ".focus-hint", ".overlay--bottom")).toBe(
        0
      );
      expect(await overlapArea(page, ".focus-hint", "#close-place")).toBe(0);
    }
  });

  test("desktop Austin history card stays above the camera row", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await awaitAppInteractive(page);
    await page.locator(".search__input").fill("Austin");
    await page
      .locator(".search__result-name")
      .filter({ hasText: /^Austin$/ })
      .click();
    await expect(page.locator(".searched-place:not(.whats-here)")).toBeVisible({
      timeout: 20_000,
    });
    await page.getByRole("button", { name: "See it over time" }).click();
    await expect(page.locator(".place-insights.is-open")).toBeVisible({
      timeout: 20_000,
    });
    expect(
      await overlapArea(page, ".place-insights.is-open", ".tilt-dock")
    ).toBe(0);
    const clear = await page.evaluate(() => {
      const history = document.querySelector(".place-insights.is-open");
      const tilt = document.querySelector(".tilt-dock");
      if (!(history instanceof HTMLElement) || !(tilt instanceof HTMLElement)) {
        return false;
      }
      return (
        history.getBoundingClientRect().bottom <=
        tilt.getBoundingClientRect().top + 1
      );
    });
    expect(clear).toBe(true);
  });
});
