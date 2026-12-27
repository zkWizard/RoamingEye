import { expect, test, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * A laptop flight to Tokyo used to leave the ground as a flat olive wash
 * after "Sharpening this photo" had already gone. The wait line stays up
 * until the close photo is actually painted, and the city pill is Tokyo.
 */

/** Flat olive ground sits near 90. A painted Tokyo photo is above 1600. */
const SHARP_GROUND_VARIANCE = 1000;

async function groundVariance(page: Page): Promise<number> {
  const png = await page.screenshot({
    type: "png",
    timeout: 60_000,
    clip: { x: 640, y: 280, width: 280, height: 280 },
  });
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
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const values: number[] = [];
    for (let i = 0; i < data.length; i += 16) {
      const r = data[i] ?? 0;
      const g = data[i + 1] ?? 0;
      const b = data[i + 2] ?? 0;
      values.push(0.2126 * r + 0.7152 * g + 0.0722 * b);
    }
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    return (
      values.reduce((sum, value) => sum + (value - mean) ** 2, 0) /
      values.length
    );
  }, png.toString("base64"));
}

async function hintState(page: Page): Promise<{
  visible: boolean;
  text: string;
}> {
  const hint = page.locator(".focus-hint");
  if ((await hint.count()) === 0) return { visible: false, text: "" };
  if (await hint.isHidden()) {
    return { visible: false, text: (await hint.textContent()) ?? "" };
  }
  return { visible: true, text: (await hint.textContent()) ?? "" };
}

test("a laptop Tokyo search sharpens the close-up photo", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await awaitAppInteractive(page);

  const input = page.locator(".search__input");
  await input.fill("Tokyo");
  const tokyo = page
    .locator(".search__result-name")
    .filter({ hasText: /^Tokyo$/ });
  await expect(tokyo).toBeVisible({ timeout: 15_000 });
  await tokyo.click();

  await expect(page.locator("#close-place")).toHaveText("Tokyo, Japan", {
    timeout: 25_000,
  });

  const sawHint = await page
    .locator(".focus-hint")
    .waitFor({ state: "visible", timeout: 8_000 })
    .then(() => true)
    .catch(() => false);

  if (sawHint) {
    await expect
      .poll(
        async () => {
          const hint = await hintState(page);
          if (!hint.visible) return "done";
          if (hint.text.includes("taking longer")) return "fallback";
          return "waiting";
        },
        { timeout: 150_000 }
      )
      .not.toBe("waiting");
    const hint = await hintState(page);
    if (!hint.text.includes("taking longer")) {
      // The wait line left because the close photo painted. Soft ground
      // here is the old bug: the line cleared while the city was still olive.
      expect(await groundVariance(page)).toBeGreaterThanOrEqual(
        SHARP_GROUND_VARIANCE
      );
    }
  }

  await expect
    .poll(async () => (await groundVariance(page)) >= SHARP_GROUND_VARIANCE, {
      timeout: 45_000,
    })
    .toBe(true);

  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Satellite photo",
    { timeout: 20_000 }
  );
  await expect(page.locator("#close-place")).toHaveText("Tokyo, Japan");
});
