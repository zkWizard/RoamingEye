import { test, expect } from "@playwright/test";
import { awaitAppInteractive, showWelcome } from "./boot";

/**
 * On a phone the welcome card sits just above the dock and spans the width.
 * N, 3D, and Orbit here used to land on the example rows, so the tap hit the
 * column instead of the search the row names.
 */

const PHONES = [
  { name: "390x844", width: 390, height: 844 },
  { name: "360x780", width: 360, height: 780 },
];

for (const phone of PHONES) {
  test(`welcome examples stay clear of the tilt column at ${phone.name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: phone.width, height: phone.height });
    await showWelcome(page);
    await page.goto("/");
    await awaitAppInteractive(page, 30_000, { keepIntro: true });
    await expect(page.locator("#intro")).toBeVisible();

    const covered = await page.evaluate(() => {
      const dock = document.querySelector(".tilt-dock");
      if (!dock || getComputedStyle(dock).display === "none") return [];
      const dockRect = dock.getBoundingClientRect();
      return [...document.querySelectorAll(".intro__example")]
        .map((el) => {
          const r = el.getBoundingClientRect();
          const x =
            Math.min(dockRect.right, r.right) - Math.max(dockRect.left, r.left);
          const y =
            Math.min(dockRect.bottom, r.bottom) - Math.max(dockRect.top, r.top);
          return x > 0 && y > 0 ? (el.textContent?.trim() ?? "") : "";
        })
        .filter(Boolean);
    });
    expect(covered).toEqual([]);

    const hit = await page.evaluate(() => {
      const row = document.querySelector(".intro__example");
      if (!row) return "missing";
      const r = row.getBoundingClientRect();
      const el = document.elementFromPoint(r.right - 8, r.top + r.height / 2);
      return el?.closest(".intro__example")
        ? "example"
        : (el?.className ?? "none");
    });
    expect(hit).toBe("example");
  });
}
