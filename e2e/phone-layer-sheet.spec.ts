import { test, expect } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * On a phone the layer list was a card about 86vw wide. A strip of globe
 * stayed visible beside it, with the tilt buttons in that strip. The list
 * is a sheet the width of the screen, sitting on the dock.
 */

const PHONES = [
  { name: "390x844", width: 390, height: 844 },
  { name: "360x780", width: 360, height: 780 },
];

for (const phone of PHONES) {
  test(`the layer list is a full-width sheet at ${phone.name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: phone.width, height: phone.height });
    await page.goto("/");
    await awaitAppInteractive(page);
    await page.locator(".layer-selector__trigger").click();
    const panel = page.locator(".layer-selector__panel.is-open");
    await expect(panel).toBeVisible();

    const box = await page.evaluate(() => {
      const el = document.querySelector(".layer-selector__panel");
      const dock = document.querySelector(".overlay--bottom");
      if (!el || !dock) return null;
      const r = el.getBoundingClientRect();
      const d = dock.getBoundingClientRect();
      return {
        left: r.left,
        rightGap: window.innerWidth - r.right,
        gapAboveDock: d.top - r.bottom,
        height: r.height,
      };
    });
    expect(box).not.toBeNull();
    expect(box!.left).toBeLessThanOrEqual(1);
    expect(box!.rightGap).toBeLessThanOrEqual(1);
    expect(Math.abs(box!.gapAboveDock)).toBeLessThanOrEqual(2);
    expect(box!.height).toBeGreaterThan(phone.height * 0.45);
  });
}
