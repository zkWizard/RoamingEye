import { expect, type Page } from "@playwright/test";

/**
 * A viewport point that is over the rendered globe AND clear of the
 * bottom-centre HUD stack (layer selector + legend + timeline + status).
 *
 * That stack is anchored to the bottom of the viewport and grows UPWARD as the
 * active layer's legend gains lines. It has reached within a single pixel of
 * the vertical centre, so specs that pointed at the exact centre began
 * intercepting `#controls` instead of the canvas — a click or hover that never
 * reaches the globe, failing in a way that reads like a raycast, marker, or
 * probe regression. Sampling above the centre keeps a wide margin.
 *
 * At the default camera distance the globe's silhouette covers roughly 0.8 of
 * the viewport's half-height, so 0.3 * height is comfortably on the sphere.
 * The `elementFromPoint` check states the precondition explicitly, so a future
 * HUD change fails loudly here rather than somewhere unrelated.
 */
export async function globePoint(
  page: Page
): Promise<{ x: number; y: number }> {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error("no viewport");
  const x = Math.round(viewport.width / 2);
  const y = Math.round(viewport.height * 0.3);
  const hitId = await page.evaluate(
    ([px, py]) => document.elementFromPoint(px, py)?.id ?? "",
    [x, y] as const
  );
  expect(
    hitId,
    `globe sample point (${x}, ${y}) is covered by "${hitId}": the HUD stack has grown over it`
  ).toBe("globe");
  return { x, y };
}

/** Stop the idle turn so a later aim still matches the camera. */
export async function holdIdleSpin(page: Page): Promise<void> {
  const pt = await globePoint(page);
  await page.mouse.move(pt.x, pt.y);
}

/** Camera from the share hash, or the default whole-Earth pose. */
export async function readLiveCamera(page: Page): Promise<{
  lat: number;
  lon: number;
  distance: number;
}> {
  // The hash waits 400ms after the camera moves. A longer wait lets the
  // idle turn start again, and then the share link never sits still.
  await page.waitForTimeout(500);
  return page.evaluate(() => {
    const params = new URLSearchParams(location.hash.slice(1));
    const read = (key: string): number => {
      const raw = params.get(key);
      if (raw === null || raw === "") return Number.NaN;
      return Number(raw);
    };
    const lat = read("lat");
    const lon = read("lon");
    const alt = read("alt");
    const compact = document
      .getElementById("app")
      ?.classList.contains("mobile-compact-ui");
    return {
      lat: Number.isFinite(lat) ? lat : 0,
      lon: Number.isFinite(lon) ? lon : compact ? 0 : -90,
      distance: Number.isFinite(alt) ? 1 + alt : compact ? 5.78 : 3.2,
    };
  });
}

/** A globe click now opens What's here. The history chart is one more tap. */
export async function openHistoryChart(page: Page): Promise<void> {
  const card = page.locator(".whats-here");
  await expect(card).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "See history chart" }).click();
}
