import { expect, test, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * The Pacific Northwest and Amazon rain wonders open close enough that the
 * coarse rain cells used to fade off, leaving a bare photo. The newest day
 * can also be dry over one region. Both wonders should land on rain colour.
 */

const VIEWS = [
  { name: "1280x800", width: 1280, height: 800 },
  { name: "390x844", width: 390, height: 844 },
] as const;

async function rainColourPixels(page: Page): Promise<number> {
  const png = await page.screenshot({ type: "png" });
  return page.evaluate(async (b64) => {
    const img = document.createElement("img");
    img.src = "data:image/png;base64," + b64;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return 0;
    ctx.drawImage(img, 0, 0);
    const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const { data, width, height } = frame;
    const yMin = Math.floor(height * 0.18);
    const yMax = Math.floor(height * 0.72);
    const xMax = Math.floor(width * (width > 700 ? 0.7 : 1));
    let count = 0;
    for (let y = yMin; y < yMax; y += 2) {
      for (let x = 0; x < xMax; x += 2) {
        const i = (y * width + x) * 4;
        const r = data[i] ?? 0;
        const g = data[i + 1] ?? 0;
        const b = data[i + 2] ?? 0;
        const lightBlue = b > 170 && g > 120 && r < 170 && b > r + 30;
        const purple = r > 90 && b > 120 && b > g + 20 && r > g;
        const heavy = r > 200 && b > 180 && g > 160 && r + b > g + 80;
        if (lightBlue || purple || heavy) count += 1;
      }
    }
    return count;
  }, png.toString("base64"));
}

async function openRainWonder(
  page: Page,
  id: string,
  width: number,
  height: number
): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.goto(`/#wonder=${id}`);
  await awaitAppInteractive(page);
  await expect(page.locator(".wonder-card")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Rain & snow"
  );
}

for (const view of VIEWS) {
  test(`Pacific Northwest rain wonder shows rain at ${view.name}`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openRainWonder(
      page,
      "pacific-northwest-rain",
      view.width,
      view.height
    );
    await expect(page.locator(".wonder-card__name")).toHaveText(
      "Pacific Northwest rain"
    );
    await expect(page.locator(".wonder-card__blurb")).toHaveText(
      /Rain and snow paint the Pacific Northwest on .+\./
    );
    await expect
      .poll(() => rainColourPixels(page), { timeout: 45_000 })
      .toBeGreaterThan(80);
  });
}

test("Amazon rain wonder shows a rain band", async ({ page }) => {
  test.setTimeout(120_000);
  await openRainWonder(page, "amazon-rain-band", 1280, 800);
  await expect(page.locator(".wonder-card__name")).toHaveText("Amazon rain");
  await expect(page.locator(".wonder-card__blurb")).toHaveText(
    /A wide rain band sits over the green Amazon forest.*\./
  );
  await expect
    .poll(() => rainColourPixels(page), { timeout: 45_000 })
    .toBeGreaterThan(80);
});
