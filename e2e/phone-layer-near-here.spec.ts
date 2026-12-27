import { test, expect, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * On a phone the layer list is a solid sheet the width of the screen.
 * Near here is a fixed card above the dock and paints above that sheet,
 * so it covered the rows along the bottom. The card steps aside while
 * the sheet is open and comes back when the sheet closes. A desktop
 * window keeps both, since the list there is a small menu.
 */

async function openParisNearHere(page: Page): Promise<void> {
  await page.goto("/#do=fly:paris");
  await awaitAppInteractive(page);
  // The searched place card owns the corner and hides Near here until it
  // closes. The layer sheet check needs the card that used to cover the rows.
  const place = page.locator(".searched-place");
  await expect(place).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Close place card" }).click();
  await expect(place).toBeHidden();
  const card = page.locator(".near-here");
  await expect(card).toBeVisible({ timeout: 20_000 });
  await expect(card.locator(".near-here__place")).toHaveText("Paris");
}

test.describe("Near here and the layer sheet", () => {
  test.describe.configure({ timeout: 60_000 });

  test("the phone layer sheet is not covered by Near here", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openParisNearHere(page);
    const card = page.locator(".near-here");

    await page.locator(".layer-selector__trigger").click();
    const panel = page.locator(".layer-selector__panel.is-open");
    await expect(panel).toBeVisible();
    await expect(card).toBeHidden();

    const blocked = await page.evaluate(() => {
      const sheet = document.querySelector(".layer-selector__panel");
      if (!sheet) return ["missing sheet"];
      const box = sheet.getBoundingClientRect();
      const problems: string[] = [];
      const points = [
        [box.left + box.width / 2, box.bottom - 24],
        [box.left + 48, box.bottom - 72],
      ];
      for (const [x, y] of points) {
        const hit = document.elementFromPoint(x, y);
        if (!hit || !sheet.contains(hit)) {
          problems.push(
            `${Math.round(x)},${Math.round(y)} -> ${hit?.className || "none"}`
          );
        }
      }
      const options = [
        ...sheet.querySelectorAll<HTMLElement>(".layer-selector__option"),
      ].filter(
        (el) =>
          el.getClientRects().length > 0 &&
          el.closest("details:not([open])") === null
      );
      const last = options[options.length - 1];
      if (!last) return [...problems, "missing last option"];
      last.scrollIntoView({ block: "nearest" });
      const row = last.getBoundingClientRect();
      const y = Math.min(Math.max(row.top + 12, box.top + 4), box.bottom - 4);
      const hit = document.elementFromPoint(row.left + 24, y);
      if (!hit || !last.contains(hit)) {
        problems.push(`last option -> ${hit?.className || "none"}`);
      }
      return problems;
    });
    expect(blocked).toEqual([]);

    await page.locator(".layer-selector__trigger").click();
    await expect(panel).toBeHidden();
    await expect(card).toBeVisible();
  });

  test("Near here stays beside the layer list on a desktop", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openParisNearHere(page);
    const card = page.locator(".near-here");

    await page.locator(".layer-selector__trigger").click();
    const panel = page.locator(".layer-selector__panel.is-open");
    await expect(panel).toBeVisible();
    await expect(card).toBeVisible();

    const overlaps = await page.evaluate(() => {
      const sheet = document.querySelector(".layer-selector__panel");
      const near = document.querySelector(".near-here");
      if (!sheet || !near) return true;
      const a = sheet.getBoundingClientRect();
      const b = near.getBoundingClientRect();
      if (b.width === 0 || b.height === 0) return true;
      return !(
        a.right <= b.left ||
        a.left >= b.right ||
        a.bottom <= b.top ||
        a.top >= b.bottom
      );
    });
    expect(overlaps).toBe(false);
  });
});
