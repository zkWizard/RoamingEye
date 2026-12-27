import { expect, test, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * Countries should open on a first-tap invite, fly to a chosen country,
 * and keep the card off Explore, the camera row, and the timeline.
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

async function layout(page: Page) {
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
      width: window.innerWidth,
      height: window.innerHeight,
      card: box(document.querySelector("#country-explorer")),
      explore: box(document.querySelector("#explore")),
      tilt: box(document.querySelector(".tilt-dock")),
      dock: box(document.querySelector("#controls")),
      search: box(document.querySelector(".search")),
      lead:
        document.querySelector(".country-explorer__lead")?.textContent ?? "",
      selected:
        document.querySelector(".country-explorer__name")?.textContent ?? "",
      starters: [
        ...document.querySelectorAll(".country-explorer__starter"),
      ].map((el) => el.textContent?.replace(/\s+/g, " ").trim() ?? ""),
    };
  });
}

function expectClearCard(
  framed: Awaited<ReturnType<typeof layout>>,
  phone: boolean
): void {
  expect(framed.card).not.toBeNull();
  if (!framed.card) return;
  expect(framed.card.left).toBeGreaterThanOrEqual(0);
  expect(framed.card.top).toBeGreaterThanOrEqual(0);
  expect(framed.card.right).toBeLessThanOrEqual(framed.width + 1);
  expect(framed.card.bottom).toBeLessThanOrEqual(framed.height + 1);
  expect(overlaps(framed.card, framed.dock)).toBe(false);
  expect(overlaps(framed.card, framed.tilt)).toBe(false);
  expect(overlaps(framed.card, framed.search)).toBe(false);
  expect(overlaps(framed.card, framed.explore)).toBe(false);
  if (phone && framed.dock) {
    expect(framed.card.bottom).toBeLessThanOrEqual(framed.dock.top + 1);
    expect(framed.card.left).toBeLessThan(20);
    expect(framed.card.right).toBeGreaterThan(framed.width - 20);
  }
  if (!phone && framed.explore) {
    expect(framed.card.top).toBeGreaterThanOrEqual(framed.explore.bottom - 1);
  }
}

test("Countries opens with starter picks and keeps the card clear", async ({
  page,
}) => {
  test.setTimeout(150_000);

  for (const size of [
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(size);
    await page.goto("/");
    await awaitAppInteractive(page);
    const chip = page.locator("#explore-countries");
    await expect(chip).toBeVisible({ timeout: 20_000 });
    await chip.click();
    await expect(page.locator("#country-explorer")).toBeVisible();
    await expect(page.locator(".country-explorer__lead")).toHaveText(
      "Pick a country to see it on the globe."
    );
    const open = await layout(page);
    expect(open.starters.some((label) => label.includes("Japan"))).toBe(true);
    expect(open.selected).toBe("");
    expectClearCard(open, size.width <= 540);

    await page.locator("[data-country-search]").fill("Nigeria");
    const nigeria = page.locator(
      '.country-explorer__match[data-country-id="nigeria"]'
    );
    await expect(nigeria).toBeVisible();
    await nigeria.click();
    await expect(page.locator(".country-explorer__name")).toHaveText("Nigeria");
    if (size.width <= 540) {
      await page.getByRole("button", { name: "Show facts" }).click();
    }
    await expect(page.locator(".country-explorer__facts")).toContainText(
      "Abuja"
    );
    await expect(page.locator(".country-explorer__facts")).not.toContainText(
      "largest city"
    );
    await expect(
      page.getByRole("button", { name: "See Nigeria" })
    ).toBeVisible();
    await expect(page.locator("[data-country-search]")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Pick another country" })
    ).toBeVisible();

    await page.locator("[data-country-search]").fill("");
    await page
      .locator(".country-explorer__starter", { hasText: "Japan" })
      .click();
    await expect(page.locator(".country-explorer__name")).toHaveText("Japan");
    if (size.width <= 540) {
      await expect(
        page.getByRole("button", { name: "Show facts" })
      ).toBeVisible();
      await page.getByRole("button", { name: "Show facts" }).click();
    }
    await expect(page.getByRole("button", { name: "See Japan" })).toBeVisible();
    await expect(page.locator(".country-explorer__facts")).toBeVisible();
    await expect(page.locator(".country-explorer__facts")).toContainText(
      "Tokyo"
    );
    await expect(page.locator(".country-explorer__facts")).toContainText(
      "Money: yen."
    );
    const fly = await page.locator("[data-see-country]").boundingBox();
    const panel = await page.locator(".country-explorer__panel").boundingBox();
    expect(fly).not.toBeNull();
    expect(panel).not.toBeNull();
    if (fly && panel) {
      expect(fly.y + fly.height).toBeLessThanOrEqual(
        panel.y + panel.height + 1
      );
    }
    const picked = await layout(page);
    expectClearCard(picked, size.width <= 540);

    await page.getByRole("button", { name: "See Japan" }).click();
    await expect(
      page.getByRole("button", { name: "Show facts" })
    ).toBeVisible();
    await expect(page.locator(".country-explorer__facts")).toHaveCount(0);

    await page.locator("[data-close-countries]").click();
    await expect(page.locator("#country-explorer")).toBeHidden();
    await expect(chip).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator(".tilt-dock")).toBeVisible();
    await expect(page.locator("#controls")).toBeVisible();
    await expect(page.locator("#explore")).toBeVisible();
  }
});
