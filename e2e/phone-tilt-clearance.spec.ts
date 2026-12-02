import { test, expect } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * Zoomed in on a phone, Near here spans the bottom of the globe. N, 3D, and
 * Orbit here used to sit in that same rectangle, under the card, so they
 * vanished and a tap on 3D opened whatever row was underneath. The card now
 * stops short of that column.
 */

const PHONES = [
  { name: "390x844", width: 390, height: 844 },
  { name: "360x780", width: 360, height: 780 },
];

const VIEW = "/#lat=40.75&lon=-73.99&alt=0.15";

for (const phone of PHONES) {
  test.describe(`3D controls beside Near here on ${phone.name}`, () => {
    test.use({
      viewport: { width: phone.width, height: phone.height },
      hasTouch: true,
      isMobile: true,
    });

    test("the 3D button stays visible and tappable", async ({ page }) => {
      await page.goto(VIEW);
      await awaitAppInteractive(page);
      const card = page.locator(".near-here");
      const tilt = page.locator(".tilt-dock__3d");
      await expect(card).toBeVisible({ timeout: 20_000 });
      await expect(tilt).toBeVisible();

      const overlap = await page.evaluate(() => {
        const a = document.querySelector(".near-here")!.getBoundingClientRect();
        const b = document.querySelector(".tilt-dock")!.getBoundingClientRect();
        const x = Math.max(
          0,
          Math.min(a.right, b.right) - Math.max(a.left, b.left)
        );
        const y = Math.max(
          0,
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
        );
        return Math.round(x) * Math.round(y);
      });
      expect(overlap).toBe(0);

      const box = await tilt.boundingBox();
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
      const hit = await page.evaluate(() => {
        const el = document.querySelector(".tilt-dock__3d")!;
        const r = el.getBoundingClientRect();
        const top = document.elementFromPoint(
          r.left + r.width / 2,
          r.top + r.height / 2
        );
        return top === el || el.contains(top);
      });
      expect(hit).toBe(true);
    });
  });
}
