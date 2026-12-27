import { crc32, deflateSync } from "node:zlib";
import { expect, test, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * The Pacific Northwest and Amazon rain wonders open close enough that the
 * coarse rain cells used to fade off, leaving a bare photo. The newest day
 * can also be dry over one region. Both wonders should land on rain colour.
 *
 * The check stubs NASA rain tiles with one published rain colour, hides the
 * chrome, and reads the middle of the globe. A full-page colour count mixed
 * in ocean and UI, so it passed even when the rain layer had faded off.
 */

const VIEWS = [
  { name: "1280x800", width: 1280, height: 800 },
  { name: "390x844", width: 390, height: 844 },
] as const;

/** NASA light-rain green. The globe repaints this to the display blue. */
function rainTilePng(): Buffer {
  const chunk = (tag: string, data: Buffer): Buffer => {
    const body = Buffer.concat([Buffer.from(tag), data]);
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body) >>> 0, 8 + data.length);
    return out;
  };
  const width = 64;
  const height = 64;
  const raw = Buffer.alloc((1 + width * 4) * height);
  for (let y = 0; y < height; y++) {
    const row = y * (1 + width * 4);
    for (let x = 0; x < width; x++) {
      const i = row + 1 + x * 4;
      raw[i] = 0;
      raw[i + 1] = 118;
      raw[i + 2] = 78;
      raw[i + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const RAIN_TILE_PNG = rainTilePng();

async function stubRainPicture(page: Page): Promise<void> {
  // A glob such as **/*IMERG* misses WMTS tiles: * does not cross a slash,
  // so the layer segment matches and the rest of the path does not.
  await page.route(/IMERG_Precipitation_Rate/, async (route) => {
    const url = route.request().url();
    if (url.includes("DescribeDomains") || url.includes("GetCapabilities")) {
      await route.continue();
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "image/png",
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store",
      },
      body: RAIN_TILE_PNG,
    });
  });
}

async function hideChrome(page: Page): Promise<void> {
  await page.addStyleTag({
    content:
      "body * { visibility: hidden !important; } #globe { visibility: visible !important; }",
  });
}

async function rainPaintPixels(page: Page): Promise<number> {
  const png = await page.locator("#globe").screenshot({ type: "png" });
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
    const y0 = Math.floor(height * 0.28);
    const y1 = Math.floor(height * 0.68);
    const x0 = Math.floor(width * 0.28);
    const x1 = Math.floor(width * 0.68);
    let count = 0;
    for (let y = y0; y < y1; y += 2) {
      for (let x = x0; x < x1; x += 2) {
        const i = (y * width + x) * 4;
        const r = data[i] ?? 0;
        const g = data[i + 1] ?? 0;
        const b = data[i + 2] ?? 0;
        // Stubbed light rain is cyan-blue. Terrain light can darken it
        // toward rgb(44, 77, 108) or leave it near rgb(126, 200, 255).
        const dark =
          Math.abs(r - 44) <= 10 &&
          Math.abs(g - 77) <= 10 &&
          Math.abs(b - 108) <= 12;
        const bright =
          Math.abs(r - 126) <= 18 &&
          Math.abs(g - 200) <= 18 &&
          Math.abs(b - 254) <= 18;
        if (dark || bright) count += 1;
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
  await stubRainPicture(page);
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
    await hideChrome(page);
    await expect
      .poll(() => rainPaintPixels(page), { timeout: 45_000 })
      .toBeGreaterThan(2_000);
  });
}

test("Amazon rain wonder shows a rain band", async ({ page }) => {
  test.setTimeout(120_000);
  await openRainWonder(page, "amazon-rain-band", 1280, 800);
  await expect(page.locator(".wonder-card__name")).toHaveText("Amazon rain");
  await expect(page.locator(".wonder-card__blurb")).toHaveText(
    /A wide rain band sits over the green Amazon forest.*\./
  );
  await hideChrome(page);
  await expect
    .poll(() => rainPaintPixels(page), { timeout: 45_000 })
    .toBeGreaterThan(2_000);
});
