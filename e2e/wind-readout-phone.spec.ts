import { test, expect, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * On a phone the Wind now card covers the wind readout.
 *
 * Measured on main with Weather now on. At 390x844 the chip
 * "Light wind from the south-southwest, 6 miles an hour" used to sit at y=287 and the card, 210px wide
 * from the left, runs down to y=307, so 118px of the speed is hidden and
 * only "SSW (204°)" shows. At 360x780 the chip wraps and the card covers
 * it completely across its height.
 *
 * The chip now stacks above the card, under the search field. This file
 * is phone widths only. A short desktop window shares the old placement
 * rule and is left alone.
 */

const PHONES = [
  { name: "390x844", width: 390, height: 844 },
  { name: "360x780", width: 360, height: 780 },
];

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
  text: string;
}

async function boxes(page: Page): Promise<{ readout: Box; card: Box }> {
  return page.evaluate(() => {
    const read = (sel: string): Box => {
      const el = document.querySelector(sel);
      if (!el) throw new Error(`missing ${sel}`);
      const r = el.getBoundingClientRect();
      return {
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
        text: (el.textContent ?? "").replace(/\s+/g, " ").trim(),
      };
    };
    return { readout: read(".weather-readout"), card: read(".weather-card") };
  });
}

function overlaps(a: Box, b: Box): boolean {
  const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return x > 1 && y > 1;
}

for (const phone of PHONES) {
  test(`the wind chip stays clear of the open Wind now card at ${phone.name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: phone.width, height: phone.height });
    await page.goto("/#do=layer:wind");
    await awaitAppInteractive(page);

    const readout = page.locator(".weather-readout");
    const card = page.locator(".weather-card");
    await expect(readout).toBeVisible({ timeout: 20_000 });
    await expect(card).toBeVisible();
    await expect(card).toContainText("Wind now");

    await expect
      .poll(async () => (await boxes(page)).readout.text, { timeout: 20_000 })
      .toMatch(/miles an hour|Almost no wind|No wind/);

    const found = await boxes(page);
    expect(found.readout.width).toBeGreaterThan(40);
    expect(found.readout.height).toBeGreaterThan(16);
    expect(found.card.width).toBeGreaterThan(40);
    expect(found.card.height).toBeGreaterThan(40);
    expect(overlaps(found.readout, found.card)).toBe(false);
    expect(found.readout.bottom).toBeLessThanOrEqual(found.card.top + 1);
    expect(found.readout.top).toBeGreaterThanOrEqual(0);
    expect(found.card.bottom).toBeLessThanOrEqual(phone.height);
    expect(found.readout.right).toBeLessThanOrEqual(phone.width);
    expect(found.card.right).toBeLessThanOrEqual(phone.width);
  });
}
