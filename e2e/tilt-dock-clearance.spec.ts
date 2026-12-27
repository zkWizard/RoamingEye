import { test, expect } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * On a window about 1024 to 1200px wide the centred timeline runs under
 * the compass row. Orbit here used to sit on the layer chip and take the
 * click. The compass row lifts above the dock from 900px up, and a phone
 * parks the row on the left. The chip stays hittable at every size.
 */

const COVERED = [
  { width: 1024, height: 768 },
  { width: 1100, height: 800 },
  { width: 1180, height: 820 },
];

const CLEAR = [
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
];

test("the compass row clears the layer chip where the timeline used to run under it", async ({
  page,
}) => {
  await page.setViewportSize(COVERED[0]);
  await page.goto("/");
  await awaitAppInteractive(page);

  for (const size of [...COVERED, ...CLEAR]) {
    await page.setViewportSize(size);
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const trigger = document.querySelector(".layer-selector__trigger");
            const tilt = document.querySelector(".tilt-dock");
            const dock = document.querySelector("#controls");
            if (!trigger || !tilt || !dock) return "missing";
            const tr = trigger.getBoundingClientRect();
            const tl = tilt.getBoundingClientRect();
            const dk = dock.getBoundingClientRect();
            const hit = document.elementFromPoint(
              Math.round(tr.left + 4),
              Math.round(tr.top + 8)
            );
            const onChip = !!hit?.closest(".layer-selector__trigger");
            const rowsOverlap =
              tl.left < tr.right &&
              tr.left < tl.right &&
              tl.top < tr.bottom &&
              tr.top < tl.bottom;
            const dockClear = tl.bottom <= dk.top + 1;
            return onChip && !rowsOverlap && dockClear;
          }),
        {
          message: `compass row covers the layer chip at ${size.width}x${size.height}`,
        }
      )
      .toBe(true);
  }
});

test("a phone keeps the compass column on the left of the timeline", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await awaitAppInteractive(page);

  const layout = await page.evaluate(() => {
    const trigger = document.querySelector(".layer-selector__trigger")!;
    const orbit = document.querySelector(".tilt-dock__orbit")!;
    const tr = trigger.getBoundingClientRect();
    const ob = orbit.getBoundingClientRect();
    const hit = document.elementFromPoint(
      Math.round(tr.left + 4),
      Math.round(tr.top + 8)
    );
    return {
      chipHit: !!hit?.closest(".layer-selector__trigger"),
      orbitOnLeft: ob.left < window.innerWidth / 2,
    };
  });

  expect(layout.chipHit).toBe(true);
  expect(layout.orbitOnLeft).toBe(true);
});
