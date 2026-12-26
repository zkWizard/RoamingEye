import { test, expect } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * A fresh load of `#do=layer:<id>` has to turn on the layer that id names.
 * Fires, earthquakes, cyclones, and Today's Earth are live overlays. Their
 * toolbar ids were rejected, so the link toasted "Couldn't find that layer"
 * and left the monthly map alone. Rain and wind are the controls: rain is a
 * monthly layer, wind an overlay that already resolved.
 */

const SIZES = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
] as const;

const LINKS: ReadonlyArray<{
  id: string;
  hash: string;
  overlay?: string;
  layer: string;
}> = [
  {
    id: "fires",
    hash: "#do=layer:fires",
    overlay: "fires",
    layer: "Greenery",
  },
  {
    id: "quakes",
    hash: "#do=layer:quakes",
    overlay: "quakes",
    layer: "Greenery",
  },
  {
    id: "earthquakes",
    hash: "#do=layer:earthquakes",
    overlay: "quakes",
    layer: "Greenery",
  },
  {
    id: "cyclones",
    hash: "#do=layer:cyclones",
    overlay: "cyclones",
    layer: "Greenery",
  },
  {
    id: "today-earth",
    hash: "#do=layer:today-earth",
    overlay: "today-earth",
    layer: "Today's Earth",
  },
  {
    id: "true colour",
    hash: `#do=layer:${encodeURIComponent("true colour")}`,
    overlay: "today-earth",
    layer: "Today's Earth",
  },
  { id: "rain", hash: "#do=layer:rain", layer: "Rain & snow" },
  {
    id: "wind",
    hash: "#do=layer:wind",
    overlay: "weather",
    layer: "Greenery",
  },
];

for (const size of SIZES) {
  test.describe(`${size.width}x${size.height}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    for (const link of LINKS) {
      test(`#do=layer opens ${link.id}`, async ({ page }) => {
        test.setTimeout(60_000);
        const errors: string[] = [];
        page.on("pageerror", (err) => errors.push(err.message));
        await page.goto(`/${link.hash}`);
        await awaitAppInteractive(page);
        if (link.overlay) {
          await expect(
            page.locator(`.toolbar__item[data-overlay="${link.overlay}"]`)
          ).toHaveAttribute("aria-pressed", "true", { timeout: 20_000 });
        }
        await expect(page.locator(".layer-selector__current")).toHaveText(
          link.layer,
          { timeout: 20_000 }
        );
        await expect(page.getByText("Couldn't find that layer.")).toHaveCount(
          0
        );
        expect(errors).toEqual([]);
      });
    }
  });
}
