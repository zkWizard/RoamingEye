import { expect, test, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * Surprise me should land on two different curated views, with a short
 * note and Another spot, and the card must stay off Explore, the place
 * card, and the bottom dock.
 */

const VIEWS = [
  { name: "1440x900", width: 1440, height: 900 },
  { name: "1280x800", width: 1280, height: 800 },
  { name: "390x844", width: 390, height: 844 },
] as const;

async function openSurprise(page: Page, phone: boolean): Promise<void> {
  const button = page.locator("#surprise-me");
  await expect(button).toBeVisible();
  const box = await button.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeGreaterThan(phone ? 72 : 40);
  expect(box!.height).toBeGreaterThan(phone ? 28 : 24);
  await expect(button).toHaveCSS("opacity", "1");
  await button.click();
}

async function cardName(page: Page): Promise<string> {
  const card = page.locator(".wonder-card");
  await expect(card).toBeVisible({ timeout: 30_000 });
  const name = (await card.locator(".wonder-card__name").textContent()) ?? "";
  expect(name.trim().length).toBeGreaterThan(0);
  return name.trim();
}

/** Close-up SwiftShader frames can stall later page calls. Pause drawing first. */
async function pauseRender(page: Page): Promise<void> {
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForFunction(
    () =>
      (window as unknown as { __RENDER_ACTIVE__?: boolean })
        .__RENDER_ACTIVE__ === false,
    null,
    { timeout: 5_000 }
  );
}

async function resumeRender(page: Page): Promise<void> {
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => false,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

async function expectClearCard(page: Page): Promise<void> {
  const overlap = await page.evaluate(() => {
    const box = (sel: string) => {
      const el = document.querySelector(sel);
      if (!(el instanceof HTMLElement) || el.hidden) return null;
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden")
        return null;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return null;
      return { top: r.top, right: r.right, bottom: r.bottom, left: r.left };
    };
    const hits = (
      a: { top: number; right: number; bottom: number; left: number },
      b: { top: number; right: number; bottom: number; left: number }
    ) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
    const card = box(".wonder-card");
    if (!card) return "missing-card";
    const explore = box("#explore");
    if (explore && hits(card, explore)) return "explore";
    const place = box(".searched-place");
    if (place && hits(card, place)) return "place";
    const dock = box("#controls");
    if (dock && hits(card, dock)) return "dock";
    const tilt = box(".tilt-dock");
    if (tilt && hits(card, tilt)) return "camera-row";
    const placePill = box("#close-place");
    if (placePill && hits(card, placePill)) return "place-pill";
    return "";
  });
  expect(overlap, "surprise card overlap").toBe("");
}

for (const view of VIEWS) {
  test(`Surprise me shows two distinct spots without overlap at ${view.name}`, async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: view.width, height: view.height });
    await page.goto("/");
    await awaitAppInteractive(page);
    const phone = view.width <= 540;
    await openSurprise(page, phone);
    const first = await cardName(page);
    await pauseRender(page);
    await expect(page.locator(".wonder-card__blurb")).toHaveText(/.+\./);
    await expect(page.locator(".wonder-card__another")).toHaveText(
      "Another spot"
    );
    await expectClearCard(page);

    await resumeRender(page);
    await page.locator(".wonder-card__another").click();
    await expect
      .poll(async () => cardName(page), { timeout: 30_000 })
      .not.toBe(first);
    const second = await cardName(page);
    expect(second).not.toBe(first);
    await pauseRender(page);
    await expect(page.locator(".wonder-card__blurb")).toHaveText(/.+\./);
    await expectClearCard(page);
  });
}

for (const view of VIEWS) {
  test(`Rain surprise card stays clear of chrome at ${view.name}`, async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: view.width, height: view.height });
    await page.goto("/#wonder=pacific-northwest-rain");
    await awaitAppInteractive(page);
    await expect(page.locator(".wonder-card")).toBeVisible({ timeout: 20_000 });
    await expect(page.locator(".wonder-card__name")).toHaveText(
      "Pacific Northwest rain"
    );
    await expect(page.locator(".layer-selector__current")).toHaveText(
      "Rain & snow"
    );
    await pauseRender(page);
    await expectClearCard(page);
  });
}
