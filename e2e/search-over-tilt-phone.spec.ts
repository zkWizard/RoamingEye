import { test, expect, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * On a phone the search list drops over N, 3D, Whole Earth, and Orbit here.
 * Those buttons hide while the list is open so every row stays readable and
 * tappable, then come back when the list closes. Opening search must not
 * move or resize the globe.
 */

test.describe("search list and the camera stack on a phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("an open list hides the camera buttons, then Escape brings them back", async ({
    page,
  }) => {
    await page.goto("/");
    await awaitAppInteractive(page);
    await expect(page.locator(".tilt-dock__orbit")).toBeVisible();

    const before = await phoneGlobeSeat(page);
    expect(before.globe.width).toBeGreaterThan(80);
    expect(before.globe.height).toBeGreaterThan(80);

    await page.locator(".search__input").click();
    await expect(page.locator(".search__results")).toHaveClass(/is-open/);
    await expect(page.locator(".tilt-dock")).toBeHidden();
    const open = await phoneGlobeSeat(page);
    expect(open.canvas).toEqual(before.canvas);
    expect(open.dockDisplay).not.toBe("none");
    expect(open.dockWidth).toBeGreaterThan(1);
    expect(Math.abs(open.globe.width - before.globe.width)).toBeLessThan(8);
    expect(Math.abs(open.globe.height - before.globe.height)).toBeLessThan(8);
    expect(Math.abs(open.globe.cx - before.globe.cx)).toBeLessThan(8);
    expect(Math.abs(open.globe.cy - before.globe.cy)).toBeLessThan(8);

    const rowHit = await page.evaluate(() => {
      const row = document.querySelector(".search__result");
      if (!(row instanceof HTMLElement)) return "missing";
      const rect = row.getBoundingClientRect();
      const hit = document.elementFromPoint(
        rect.left + Math.min(24, rect.width / 2),
        rect.top + rect.height / 2
      );
      if (!hit) return "none";
      if (hit.closest(".search")) return "search";
      if (hit.closest(".tilt-dock")) return "tilt";
      return "other";
    });
    expect(rowHit).toBe("search");

    await page.locator(".search__input").press("Escape");
    await expect(page.locator(".search")).not.toHaveClass(/is-open/);
    await expect(page.locator(".tilt-dock__orbit")).toBeVisible();
    await expect(page.locator(".tilt-dock__compass")).toBeVisible();
    const closed = await phoneGlobeSeat(page);
    expect(closed.canvas).toEqual(before.canvas);
  });
});

async function phoneGlobeSeat(page: Page): Promise<{
  canvas: { width: number; height: number };
  dockDisplay: string;
  dockWidth: number;
  globe: { width: number; height: number; cx: number; cy: number };
}> {
  const layout = await page.evaluate(() => {
    const canvas = document.querySelector("#globe");
    const dock = document.querySelector(".tilt-dock");
    if (
      !(canvas instanceof HTMLCanvasElement) ||
      !(dock instanceof HTMLElement)
    ) {
      throw new Error("phone globe or camera stack missing");
    }
    const rect = canvas.getBoundingClientRect();
    return {
      canvas: {
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      },
      dockDisplay: getComputedStyle(dock).display,
      dockWidth: dock.getBoundingClientRect().width,
    };
  });
  const png = await page.screenshot({ type: "png" });
  const globe = await page.evaluate(async (b64) => {
    const img = document.createElement("img");
    img.src = "data:image/png;base64," + b64;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("no 2d context");
    ctx.drawImage(img, 0, 0);
    const { data, width, height } = ctx.getImageData(
      0,
      0,
      canvas.width,
      canvas.height
    );
    const yMin = Math.floor(height * 0.42);
    const yMax = Math.floor(height * 0.78);
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    let lit = 0;
    for (let y = yMin; y < yMax; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = (y * width + x) * 4;
        const r = data[i] ?? 0;
        const g = data[i + 1] ?? 0;
        const b = data[i + 2] ?? 0;
        const earth =
          b > r + 8 && b > 40 && g > 20 && r + g + b > 50 && r + g + b < 620;
        if (!earth) continue;
        lit += 1;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
    if (lit < 80) throw new Error("globe pixels missing");
    return {
      width: maxX - minX,
      height: maxY - minY,
      cx: Math.round((minX + maxX) / 2),
      cy: Math.round((minY + maxY) / 2),
    };
  }, png.toString("base64"));
  return { ...layout, globe };
}
