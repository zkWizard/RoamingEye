import { test, expect, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * The Data status panel has to read cleanly on a phone: four counts in a
 * 2x2 grid, and the long explanation behind one line until someone asks.
 */

test.use({ viewport: { width: 390, height: 844 } });

async function openDataStatus(page: Page): Promise<void> {
  // On a phone the footer link is hidden with the rest of the credits.
  // The panel itself is what this test measures, so the press goes through
  // the element even while that link is off screen.
  await page.locator("#fleet-link").evaluate((el: HTMLElement) => el.click());
  await expect(page.locator("#fleet-page")).toHaveClass(/is-open/);
}

async function summaryBoxes(page: Page) {
  return page.locator(".fleet__summary-item").evaluateAll((items) =>
    items.map((item) => {
      const box = item.getBoundingClientRect();
      return {
        x: Math.round(box.x),
        y: Math.round(box.y),
        width: Math.round(box.width),
      };
    })
  );
}

function rowCount(boxes: { y: number }[]): number {
  const rows: number[] = [];
  for (const box of boxes) {
    if (!rows.some((row) => Math.abs(row - box.y) < 8)) rows.push(box.y);
  }
  return rows.length;
}

test("data status is a short 2x2 summary on a phone and a full line on a desktop", async ({
  page,
}) => {
  await page.goto("/");
  await awaitAppInteractive(page);
  await openDataStatus(page);

  const panel = page.locator("#fleet-page");
  const toggle = panel.getByRole("button", { name: "What do these mean?" });
  const more = panel.locator("#fleet-intro-more");

  await expect(panel.locator(".providers__close")).toBeFocused();
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(toggle).toHaveAttribute("aria-controls", "fleet-intro-more");
  await expect(more).toBeHidden();
  await expect(panel.locator(".fleet__intro-lead")).toHaveText(
    "Each feed this globe uses.",
    { useInnerText: true }
  );

  const leadLines = await panel.locator(".fleet__intro-lead").evaluate((el) => {
    const line = parseFloat(getComputedStyle(el).lineHeight);
    return el.getBoundingClientRect().height / line;
  });
  expect(leadLines).toBeLessThan(1.4);

  const headerShare = await panel.evaluate((root) => {
    const header = root.querySelector(".fleet__header") as HTMLElement;
    const frame = root.querySelector(".fleet__panel") as HTMLElement;
    return (
      header.getBoundingClientRect().height /
      frame.getBoundingClientRect().height
    );
  });
  expect(headerShare).toBeLessThan(0.26);

  const phone = await summaryBoxes(page);
  expect(phone).toHaveLength(4);
  expect(rowCount(phone)).toBe(2);
  expect(phone[1].x).toBeGreaterThan(phone[0].x + 40);
  expect(Math.abs(phone[1].y - phone[0].y)).toBeLessThan(8);
  expect(Math.abs(phone[2].x - phone[0].x)).toBeLessThan(8);
  expect(phone[2].y).toBeGreaterThan(phone[0].y + 24);
  expect(phone[3].x).toBeGreaterThan(phone[2].x + 40);

  const summaryBottom = await panel
    .locator(".fleet__summary")
    .evaluate((el) => el.getBoundingClientRect().bottom);
  expect(summaryBottom).toBeLessThan(844);

  const sideways = await panel.locator(".fleet__panel").evaluate((el) => {
    return el.scrollWidth - el.clientWidth;
  });
  expect(sideways).toBeLessThanOrEqual(1);

  await page.keyboard.press("Tab");
  await expect(toggle).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(more).toBeVisible();
  await expect(more).toContainText("Healthy means recent enough");
  await expect(more).toContainText("Down means it did not answer");

  await page.keyboard.press("Space");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(more).toBeHidden();

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(more).toBeVisible();

  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(toggle).toBeHidden();
  await expect(more).toBeVisible();
  await expect(panel.locator(".fleet__intro")).toContainText("in plain words", {
    useInnerText: true,
  });
  await expect(panel.locator(".fleet__intro")).toContainText(
    "Healthy means recent enough",
    { useInnerText: true }
  );

  const desktop = await summaryBoxes(page);
  expect(desktop).toHaveLength(4);
  expect(rowCount(desktop)).toBe(1);
  for (let i = 1; i < desktop.length; i += 1) {
    expect(desktop[i].x).toBeGreaterThan(desktop[i - 1].x + 40);
    expect(Math.abs(desktop[i].y - desktop[0].y)).toBeLessThan(8);
  }
});
