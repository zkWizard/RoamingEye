import { test, expect, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * The group the card names has to be on the picture. A phone used to name
 * a tighter cluster, or the Pacific, while the laptop named a country, and
 * a shot taken before the glow was drawn looked like the marks were gone.
 */

const USGS = "**earthquake.usgs.gov**";

function feature(
  id: string,
  lon: number,
  lat: number,
  place: string,
  mag: number
): object {
  return {
    type: "Feature",
    id,
    geometry: { type: "Point", coordinates: [lon, lat, mag > 5 ? 18 : 90] },
    properties: {
      mag,
      magType: "mww",
      time: Date.now() - 40 * 60 * 1000,
      place,
      status: "reviewed",
    },
  };
}

const FEED = {
  type: "FeatureCollection",
  features: [
    feature("png-a", 148, -6, "30 km S of Kimbe, Papua New Guinea", 5.2),
    feature("png-b", 147, -6.8, "25 km SSW of Lae, Papua New Guinea", 5.1),
    feature("vu", 160, -8, "80 km SSW of Lakatoro, Vanuatu", 4.6),
    feature("li", 168, -14, "southeast of the Loyalty Islands", 4.5),
    feature("fj", 175, -20, "south of the Fiji Islands", 4.5),
    feature("nz", -178, -28, "Kermadec Islands, New Zealand", 4.8),
    feature("jp-a", 140.9, 36.2, "12 km N of Sendai, Japan", 4.7),
    feature("jp-b", 141.1, 36.4, "18 km E of Sendai, Japan", 4.8),
    feature("jp-c", 140.7, 36, "9 km W of Sendai, Japan", 5),
    feature("jp-d", 141.3, 36.5, "22 km NE of Sendai, Japan", 4.6),
  ],
};

async function ask(page: Page): Promise<void> {
  await page.route(USGS, (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(FEED),
    })
  );
  await page.goto("/");
  await awaitAppInteractive(page);
  await page.locator(".search__input").fill("how many earthquakes today");
  await page
    .getByRole("option", { name: /How many earthquakes today/i })
    .click();
  await expect(page.locator(".answer-card__text")).toContainText(
    "around Papua New Guinea",
    { timeout: 20_000 }
  );
}

async function globeMarkPixels(page: Page): Promise<number> {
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
    const xMax = Math.floor(width * (width > 700 ? 0.72 : 1));
    const yMin = Math.floor(height * 0.16);
    const yMax = Math.floor(height * 0.78);
    let count = 0;
    for (let y = yMin; y < yMax; y += 1) {
      for (let x = 0; x < xMax; x += 1) {
        const i = (y * width + x) * 4;
        const r = data[i] ?? 0;
        const g = data[i + 1] ?? 0;
        const b = data[i + 2] ?? 0;
        const red = r > 180 && g < 150 && b < 140 && r > g + 40 && r > b + 40;
        const orange =
          r > 190 && g > 80 && g < 210 && b < 130 && r > b + 50 && r > g;
        if (red || orange) count += 1;
      }
    }
    return count;
  }, png.toString("base64"));
}

test(
  "the named quake group stays visible on a laptop and a phone",
  { tag: "@smoke" },
  async ({ page }) => {
    test.setTimeout(120_000);
    for (const size of [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(size);
      await ask(page);
      let marks = 0;
      const started = Date.now();
      while (Date.now() - started < 20_000) {
        marks = await globeMarkPixels(page);
        if (marks >= 80) break;
        await page.waitForTimeout(400);
      }
      expect(marks).toBeGreaterThanOrEqual(80);
      await expect(page.locator(".answer-card__text")).toContainText(
        "around Papua New Guinea"
      );
      await expect(page.locator(".answer-card__text")).not.toContainText(
        "in the Pacific"
      );
    }
  }
);
