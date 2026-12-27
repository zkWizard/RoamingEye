import { expect, test, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * Phone Discover cards and the coordinate pill have to stay readable
 * on a 390px phone.
 */

async function expandDock(page: Page): Promise<void> {
  const fold = page.locator(".controls__collapse");
  if (!(await fold.isVisible())) return;
  const collapsed = await page
    .locator(".controls")
    .evaluate((el) => el.classList.contains("is-collapsed"));
  if (collapsed) await fold.click();
}

test("phone Discover featured cards keep the hint off the border", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await page.locator("#discover-open").click();
  await expect(page.locator(".discover-panel")).toBeVisible();
  const cards = page.locator(".discover-panel__item.is-featured");
  await expect(cards.first()).toBeVisible();
  const count = await cards.count();
  expect(count).toBeGreaterThan(3);
  for (let i = 0; i < count; i += 1) {
    const card = cards.nth(i);
    await card.scrollIntoViewIfNeeded();
    const gap = await card.evaluate((el) => {
      const hint = el.querySelector(".discover-panel__hint");
      if (!hint) return -1;
      return (
        el.getBoundingClientRect().bottom - hint.getBoundingClientRect().bottom
      );
    });
    expect(gap, `featured card ${i} hint gap`).toBeGreaterThanOrEqual(6);
  }
});

test("phone coordinate pill stays above the expanded dock and credits", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#layer=precip&lat=23.61&lon=-98.95&alt=0.95");
  await awaitAppInteractive(page, 60_000);
  await expandDock(page);
  await expect
    .poll(async () => page.evaluate(() => location.hash), { timeout: 15_000 })
    .toContain("lat=23.61");

  let sawPill = false;
  for (let y = 520; y <= 640; y += 12) {
    await page.mouse.move(200, y);
    const visible = await page
      .locator("#hover-tooltip")
      .evaluate((el) => el.classList.contains("is-visible"));
    if (!visible) continue;
    sawPill = true;
    const overlap = await page.evaluate(() => {
      const tip = document.querySelector("#hover-tooltip");
      const dock = document.querySelector(".controls");
      const attr = document.querySelector(".attribution");
      const hint = document.querySelector(".explore__line");
      if (!tip || !dock || !attr) return "missing";
      const a = tip.getBoundingClientRect();
      const hits = (b: DOMRect) =>
        a.left < b.right &&
        a.right > b.left &&
        a.top < b.bottom &&
        a.bottom > b.top;
      if (hits(dock.getBoundingClientRect())) return "dock";
      if (hits(attr.getBoundingClientRect())) return "credits";
      if (hint instanceof HTMLElement) {
        const style = getComputedStyle(hint);
        if (
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          hint.getBoundingClientRect().height > 2 &&
          hits(hint.getBoundingClientRect())
        ) {
          return "hint";
        }
      }
      return "";
    });
    expect(overlap, `pill at y=${y}`).toBe("");
  }
  expect(sawPill).toBe(true);
});
