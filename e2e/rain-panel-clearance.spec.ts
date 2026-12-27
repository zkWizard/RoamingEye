import { test, expect, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * Rain and snow opens a taller timeline dock. The right-side map panel has
 * to stop above that dock on a short laptop and a taller one.
 */

async function bootRain(
  page: Page,
  width: number,
  height: number
): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.goto("/#do=layer:rain");
  await awaitAppInteractive(page);
  await expect(page.locator("#layer-selector")).toContainText("Rain & snow", {
    timeout: 20_000,
  });
  await expect(page.locator("#toolbar")).toBeVisible();
}

async function panelDockGap(page: Page): Promise<{
  gap: number;
  overlap: boolean;
  panelBottom: number;
  dockTop: number;
}> {
  return page.evaluate(() => {
    const panel = document.querySelector("#toolbar");
    const dock = document.querySelector("#controls");
    if (!(panel instanceof HTMLElement) || !(dock instanceof HTMLElement)) {
      throw new Error("missing panel or dock");
    }
    const panelBox = panel.getBoundingClientRect();
    const dockBox = dock.getBoundingClientRect();
    const overlap = !(
      panelBox.right < dockBox.left ||
      panelBox.left > dockBox.right ||
      panelBox.bottom < dockBox.top ||
      panelBox.top > dockBox.bottom
    );
    return {
      gap: Math.round(dockBox.top - panelBox.bottom),
      overlap,
      panelBottom: Math.round(panelBox.bottom),
      dockTop: Math.round(dockBox.top),
    };
  });
}

for (const view of [
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
]) {
  test(`the map panel stays clear of Rain and snow at ${view.width}x${view.height}`, async ({
    page,
  }) => {
    await bootRain(page, view.width, view.height);
    await expect
      .poll(async () => (await panelDockGap(page)).gap)
      .toBeGreaterThanOrEqual(8);
    const layout = await panelDockGap(page);
    expect(layout.overlap, JSON.stringify(layout)).toBe(false);
    const scrollable = await page.evaluate(() => {
      const body = document.querySelector("#toolbar .toolbar__body");
      if (!(body instanceof HTMLElement)) return false;
      return getComputedStyle(body).overflowY === "auto";
    });
    expect(scrollable).toBe(true);
  });
}
