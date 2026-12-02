import { test, expect } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * Map overlays is the only More-menu row that was not styled with the
 * others, so on a phone it kept the browser's grey boxed button.
 */

const PHONES = [
  { name: "390x844", width: 390, height: 844 },
  { name: "360x780", width: 360, height: 780 },
];

for (const phone of PHONES) {
  test(`Map overlays matches the other More rows at ${phone.name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: phone.width, height: phone.height });
    await page.goto("/");
    await awaitAppInteractive(page);
    await page.locator("#more-button").click();
    const map = page.locator("#map-overlays-link");
    const stories = page.locator("#stories-link");
    await expect(map).toBeVisible();
    await expect(stories).toBeVisible();

    const paint = await page.evaluate(() => {
      const read = (sel: string) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const cs = getComputedStyle(el);
        const box = el.getBoundingClientRect();
        return {
          height: box.height,
          borderTopWidth: cs.borderTopWidth,
          background: cs.backgroundColor,
          radius: cs.borderRadius,
        };
      };
      return {
        map: read("#map-overlays-link"),
        stories: read("#stories-link"),
      };
    });

    expect(paint.map).not.toBeNull();
    expect(paint.stories).not.toBeNull();
    expect(paint.map!.borderTopWidth).toBe("0px");
    expect(paint.map!.background).toBe(paint.stories!.background);
    expect(paint.map!.radius).toBe(paint.stories!.radius);
    expect(
      Math.abs(paint.map!.height - paint.stories!.height)
    ).toBeLessThanOrEqual(1);
  });
}
