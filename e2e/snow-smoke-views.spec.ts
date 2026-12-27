import { expect, test, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * Snow cover and Smoke & dust used to open on the newest month over the
 * default camera, where snow is scarce and dust looks like a photo. A pick
 * from a plain visit now opens a clear season and place. A shared date or
 * camera stays put.
 */

async function hashParts(page: Page): Promise<{
  hash: string;
  lat: number;
  lon: number;
  alt: number;
}> {
  const hash = await page.evaluate(() => location.hash);
  return {
    hash,
    lat: Number(/lat=([-0-9.]+)/.exec(hash)?.[1]),
    lon: Number(/lon=([-0-9.]+)/.exec(hash)?.[1]),
    alt: Number(/alt=([-0-9.]+)/.exec(hash)?.[1]),
  };
}

async function pickDesktopView(page: Page, id: string): Promise<void> {
  const more = page.getByRole("button", { name: "More views" });
  if (await more.isVisible()) await more.click();
  const card = page.locator(`.view-card[data-card="${id}"] .view-card__open`);
  await card.scrollIntoViewIfNeeded();
  await card.click();
}

test("picking Snow cover from a plain visit opens the winter snow line", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await pickDesktopView(page, "snow");
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Snow cover",
    { timeout: 20_000 }
  );
  await expect(page.locator(".legend__reading")).toContainText(
    "Yellow is a little snow."
  );
  await expect
    .poll(
      async () => {
        await page.keyboard.press("Shift");
        const { hash, lat, lon, alt } = await hashParts(page);
        const month = /t=(\d{4})-(\d{2})/.exec(hash);
        const mon = Number(month?.[2]);
        return (
          hash.includes("layer=snow") &&
          (mon === 11 || mon === 12 || (mon >= 1 && mon <= 3)) &&
          lat > 42 &&
          lat < 55 &&
          lon < -80 &&
          lon > -110 &&
          alt > 0.95 &&
          alt < 1.3
        );
      },
      { timeout: 20_000 }
    )
    .toBe(true);
});

test("picking Smoke and dust from a plain visit opens the summer dust stream", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await pickDesktopView(page, "smoke");
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Smoke & dust",
    { timeout: 20_000 }
  );
  await expect(page.locator(".legend__reading")).toContainText(
    "Yellow is a light haze."
  );
  await expect
    .poll(
      async () => {
        await page.keyboard.press("Shift");
        const { hash, lat, lon, alt } = await hashParts(page);
        const month = /t=(\d{4})-(\d{2})/.exec(hash);
        const mon = Number(month?.[2]);
        return (
          hash.includes("layer=aerosol") &&
          mon >= 5 &&
          mon <= 8 &&
          lat > 10 &&
          lat < 28 &&
          lon < -12 &&
          lon > -32 &&
          alt > 0.95 &&
          alt < 1.3
        );
      },
      { timeout: 20_000 }
    )
    .toBe(true);
});

test("a dated snow-cover link stays on that month", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#layer=snow&t=2026-07");
  await awaitAppInteractive(page);
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Snow cover",
    { timeout: 20_000 }
  );
  await expect(page.locator(".timeline__readout")).toContainText("Jul 2026");
  await expect
    .poll(() => page.locator("#timeline-status").textContent(), {
      timeout: 20_000,
    })
    .toContain("This month has little snow.");
});

test("a dated smoke link stays on that month", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#layer=aerosol&t=2026-10");
  await awaitAppInteractive(page);
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Smoke & dust",
    { timeout: 20_000 }
  );
  await expect(page.locator(".timeline__readout")).toContainText("Oct 2026");
});

test("a snow-cover camera link stays on that place", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#layer=snow&t=2026-07&lat=10.00&lon=20.00&alt=1.80");
  await awaitAppInteractive(page);
  await expect(page.locator(".timeline__readout")).toContainText("Jul 2026");
  await expect
    .poll(
      async () => {
        const { lat, lon } = await hashParts(page);
        return lat > 8 && lat < 12 && lon > 18 && lon < 22;
      },
      { timeout: 15_000 }
    )
    .toBe(true);
});

test("a close place stays put when Snow cover is picked", async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#lat=35.68&lon=139.76&alt=0.40");
  await awaitAppInteractive(page, 60_000);
  await pickDesktopView(page, "snow");
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Snow cover",
    { timeout: 20_000 }
  );
  await expect
    .poll(
      async () => {
        const { lat, lon } = await hashParts(page);
        return lat > 34 && lat < 37 && lon > 138 && lon < 142;
      },
      { timeout: 15_000 }
    )
    .toBe(true);
});

test("a phone pick of Snow cover opens the winter snow line", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await page.locator(".layer-selector__trigger").click();
  const more = page.locator(".layer-selector__more > summary");
  const option = page.locator(".layer-selector__option", {
    hasText: "Snow cover",
  });
  if (
    (await more.isVisible().catch(() => false)) &&
    !(await option
      .first()
      .isVisible()
      .catch(() => false))
  ) {
    await more.click();
  }
  await option.first().click();
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Snow cover",
    { timeout: 20_000 }
  );
  await expect(page.locator(".legend__reading")).toBeVisible();
  await expect(page.locator(".legend__reading")).toContainText(
    "Yellow is a little snow."
  );
  await expect
    .poll(
      async () => {
        await page.keyboard.press("Shift");
        const { hash, lat, lon, alt } = await hashParts(page);
        return (
          hash.includes("layer=snow") &&
          lat > 42 &&
          lat < 55 &&
          lon < -80 &&
          lon > -110 &&
          alt > 0.95 &&
          alt < 1.3
        );
      },
      { timeout: 20_000 }
    )
    .toBe(true);
});

test("a phone pick of Smoke and dust shows the plain sentence", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await page.locator(".layer-selector__trigger").click();
  const more = page.locator(".layer-selector__more > summary");
  const option = page.locator(".layer-selector__option", {
    hasText: "Smoke & dust",
  });
  if (
    (await more.isVisible().catch(() => false)) &&
    !(await option
      .first()
      .isVisible()
      .catch(() => false))
  ) {
    await more.click();
  }
  await option.first().click();
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Smoke & dust",
    { timeout: 20_000 }
  );
  await expect(page.locator(".legend__reading")).toBeVisible();
  await expect(page.locator(".legend__reading")).toContainText(
    "Yellow is a light haze."
  );
  await expect
    .poll(
      async () => {
        await page.keyboard.press("Shift");
        const { hash, lat, lon, alt } = await hashParts(page);
        return (
          hash.includes("layer=aerosol") &&
          lat > 10 &&
          lat < 28 &&
          lon < -12 &&
          lon > -32 &&
          alt > 0.95 &&
          alt < 1.3
        );
      },
      { timeout: 20_000 }
    )
    .toBe(true);
});

test("an earlier year stays put when Snow cover is picked", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#t=2018-07");
  await awaitAppInteractive(page);
  await expect(page.locator(".timeline__readout")).toContainText("Jul 2018");
  await pickDesktopView(page, "snow");
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Snow cover",
    { timeout: 20_000 }
  );
  await expect
    .poll(async () => {
      const text =
        (await page.locator(".timeline__readout").textContent()) ?? "";
      return /2018/.test(text) && /(Jan|Feb|Mar|Nov|Dec) 2018/.test(text);
    })
    .toBe(true);
});

test("an earlier year stays put when Smoke and dust is picked", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#t=2018-03");
  await awaitAppInteractive(page);
  await expect(page.locator(".timeline__readout")).toContainText("Mar 2018");
  await pickDesktopView(page, "smoke");
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Smoke & dust",
    { timeout: 20_000 }
  );
  await expect
    .poll(async () => {
      const text =
        (await page.locator(".timeline__readout").textContent()) ?? "";
      return /2018/.test(text) && /(May|Jun|Jul|Aug) 2018/.test(text);
    })
    .toBe(true);
});
