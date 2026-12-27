import { test, expect, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";
import { chooseFromMoreMenu } from "./actions";

/**
 * Save postcard copies the live globe into a preview. A blank WebGL read
 * used to leave the laptop preview empty, so this check waits for a picture
 * with the Earth clearly in it.
 */

async function openPostcard(page: Page): Promise<void> {
  await chooseFromMoreMenu(page, "#postcard-link");
  await expect(page.locator(".postcard.is-open")).toBeVisible();
  await expect(page.locator(".postcard__preview")).toBeVisible({
    timeout: 20_000,
  });
  await page.waitForFunction(() => {
    const img = document.querySelector(".postcard__preview");
    return (
      img instanceof HTMLImageElement &&
      img.complete &&
      img.naturalWidth > 0 &&
      img.naturalHeight > 0
    );
  });
}

async function previewLitRatio(page: Page): Promise<number> {
  return page.evaluate(() => {
    const img = document.querySelector(".postcard__preview");
    if (!(img instanceof HTMLImageElement) || img.naturalWidth < 1) return 0;
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return 0;
    ctx.drawImage(img, 0, 0);
    const { data, width, height } = ctx.getImageData(
      0,
      0,
      canvas.width,
      canvas.height
    );
    let lit = 0;
    let samples = 0;
    const step = Math.max(1, Math.floor(Math.min(width, height) / 80));
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        const i = (y * width + x) * 4;
        samples += 1;
        if ((data[i] ?? 0) + (data[i + 1] ?? 0) + (data[i + 2] ?? 0) > 40) {
          lit += 1;
        }
      }
    }
    return samples ? lit / samples : 0;
  });
}

test("a laptop Save postcard preview shows the globe", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await openPostcard(page);
  const ratio = await previewLitRatio(page);
  expect(ratio, "the postcard preview stayed blank").toBeGreaterThan(0.2);
  await expect(page.locator(".postcard__preview")).toHaveAttribute(
    "alt",
    /postcard/i
  );
});

test("a phone Save postcard preview shows the globe", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await openPostcard(page);
  const ratio = await previewLitRatio(page);
  expect(ratio, "the phone postcard preview stayed blank").toBeGreaterThan(0.2);
});
