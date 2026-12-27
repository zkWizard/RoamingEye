import { test, expect, type Page } from "@playwright/test";
import { awaitAppInteractive, showWelcome } from "./boot";

test.beforeEach(async ({ page }) => {
  await showWelcome(page);
});

/**
 * The first 30 seconds: a short welcome stays on the newest month, three
 * plain searches are one tap away, and the time slider says what it does
 * until it is used. A shared link skips the welcome. Nothing plays itself.
 */

declare global {
  interface Window {
    __reLog?: string[];
    __reAnalytics?: (event: string) => void;
    __VIEW_PITCH__?: number;
  }
}

function watchEvents(page: Page): Promise<unknown> {
  return page.addInitScript(() => {
    window.__reLog = [];
    window.__reAnalytics = (event) => {
      window.__reLog?.push(event);
    };
  });
}

async function events(page: Page): Promise<string[]> {
  return page.evaluate(() => window.__reLog ?? []);
}

/**
 * Where the hint and the open layer list share a box, is the hint the thing
 * painted on top? The hint does not take taps, so a hit test would miss it
 * even while it is drawn over the list. Hits are turned on for the check.
 */
async function hintPaintedOverList(
  page: Page
): Promise<{ overlaps: boolean; onTop: boolean }> {
  return page.evaluate(() => {
    const hint = document.getElementById("time-hint");
    const panel = document.querySelector(".layer-selector__panel");
    if (!hint || !panel) return { overlaps: false, onTop: false };
    const previous = hint.style.pointerEvents;
    hint.style.pointerEvents = "auto";
    const hintBox = hint.getBoundingClientRect();
    const panelBox = panel.getBoundingClientRect();
    const left = Math.max(hintBox.left, panelBox.left);
    const right = Math.min(hintBox.right, panelBox.right);
    const top = Math.max(hintBox.top, panelBox.top);
    const bottom = Math.min(hintBox.bottom, panelBox.bottom);
    const overlaps = right > left && bottom > top;
    const hit = overlaps
      ? document.elementFromPoint((left + right) / 2, (top + bottom) / 2)
      : null;
    hint.style.pointerEvents = previous;
    return {
      overlaps,
      onTop: !!hit && (hit === hint || hint.contains(hit)),
    };
  });
}

function centreCovered(
  cover: { x: number; y: number; width: number; height: number },
  target: { x: number; y: number; width: number; height: number }
): boolean {
  const cx = target.x + target.width / 2;
  const cy = target.y + target.height / 2;
  return (
    cover.x <= cx &&
    cx <= cover.x + cover.width &&
    cover.y <= cy &&
    cy <= cover.y + cover.height
  );
}

test("a first visit stays on the newest month, and Close keeps the slider hint", async ({
  page,
}) => {
  await watchEvents(page);
  await page.goto("/");
  await awaitAppInteractive(page, 30_000, { keepIntro: true });

  const intro = page.locator("#intro");
  await expect(intro).toBeVisible();
  await expect(intro.locator(".intro__caption")).toContainText(/right now/i);
  await expect(page.locator("#intro-skip")).toHaveText("Close");
  await expect(page.locator("#time-hint")).toHaveText(
    "Slide this bar to move through the years"
  );
  await expect(page.locator(".stories__card")).toBeHidden();

  const introBox = await intro.boundingBox();
  const globe = await page.locator("#globe").boundingBox();
  expect(centreCovered(introBox!, globe!)).toBe(false);

  await expect(page.locator(".timeline__play")).not.toHaveClass(/is-playing/);
  await expect(page.locator(".timeline__readout")).not.toContainText(/2000/);
  expect(await events(page)).not.toContain("story_autoplay_start");

  await page.locator("#intro-skip").click();
  await expect(intro).toBeHidden();
  await expect(page.locator(".timeline__play")).not.toHaveClass(/is-playing/);
  await expect(page.locator("#time-hint")).toBeVisible();

  await page.getByRole("button", { name: /Previous month/ }).click();
  await expect(page.locator("#time-hint")).toBeHidden();

  await page.reload();
  await awaitAppInteractive(page, 30_000, { keepIntro: true });
  await expect(intro).toBeHidden();
});

test("opening the layer list does not leave the timeline hint drawn over it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await awaitAppInteractive(page, 30_000, { keepIntro: true });
  await page.locator("#intro-skip").click();
  await expect(page.locator("#intro")).toBeHidden();
  await expect(page.locator("#time-hint")).toBeVisible();

  await page.locator(".layer-selector__trigger").click();
  await expect(page.locator(".layer-selector__panel")).toHaveClass(/is-open/);

  const desktop = await hintPaintedOverList(page);
  expect(desktop.overlaps).toBe(true);
  expect(desktop.onTop).toBe(false);
  await expect(page.locator("#time-hint")).not.toHaveAttribute("hidden");
  expect(
    await page.evaluate(() => localStorage.getItem("roamingeye:time-hint"))
  ).toBeNull();

  await page.keyboard.press("Escape");
  await expect(page.locator(".layer-selector__panel")).not.toHaveClass(
    /is-open/
  );
  await expect(page.locator("#time-hint")).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("roamingeye:time-hint"))
  ).toBeNull();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("#app")).toHaveClass(/mobile-compact-ui/);
  // Resizing a wide window does not fold the dock, so the phone dock is
  // open and the bubble stays off the globe. A scrub is still what retires
  // it for good.
  await expect(page.locator("#time-hint")).toBeHidden();
  await page.locator(".layer-selector__trigger").click();
  await expect(page.locator(".layer-selector__panel")).toHaveClass(/is-open/);
  const phone = await hintPaintedOverList(page);
  expect(phone.overlaps).toBe(false);
  expect(phone.onTop).toBe(false);
  await page.keyboard.press("Escape");
  await expect(page.locator("#time-hint")).toBeHidden();
  expect(
    await page.evaluate(() => localStorage.getItem("roamingeye:time-hint"))
  ).toBeNull();
});

test("the year hint stays off a single-day dock", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await awaitAppInteractive(page, 30_000, { keepIntro: true });
  await page.locator("#intro-skip").click();
  await expect(page.locator("#intro")).toBeHidden();
  const hint = page.locator("#time-hint");
  await expect(hint).toBeVisible();

  await page.evaluate(() => {
    document.getElementById("controls")?.classList.add("is-today-earth");
    const track = document.querySelector(".timeline__track");
    if (track instanceof HTMLElement) {
      track.style.display = "none";
      track.setAttribute("aria-hidden", "true");
      track.tabIndex = -1;
    }
  });
  await expect(hint).toBeHidden();

  await page.evaluate(() => {
    document.getElementById("controls")?.classList.remove("is-today-earth");
    const track = document.querySelector(".timeline__track");
    if (track instanceof HTMLElement) {
      track.style.display = "";
      track.removeAttribute("aria-hidden");
      track.tabIndex = 0;
    }
  });
  await expect(hint).toBeVisible();
});

test("an example search opens Houston and Austin rainfall", async ({
  page,
}) => {
  await watchEvents(page);
  await page.goto("/");
  await awaitAppInteractive(page, 30_000, { keepIntro: true });
  // The welcome stays one line while Explore is up. The examples return
  // after that row is hidden.
  await page.getByRole("button", { name: "Hide highlights" }).click();
  await expect(page.locator(".intro__examples")).toBeVisible();
  await page
    .locator(".intro__example", { hasText: "Houston vs Austin rainfall" })
    .click();
  await expect(page.locator("#intro")).toBeHidden();
  await expect(page.locator(".place-compare__title")).toContainText("Houston", {
    timeout: 30_000,
  });
  await expect(page.locator(".place-compare__title")).toContainText("Austin");
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Rain & snow"
  );
  await expect
    .poll(() => events(page))
    .toEqual(expect.arrayContaining(["example_search_tap", "first_search"]));
});

test("Watch the Arctic ice plays that story", async ({ page }) => {
  await page.goto("/");
  await awaitAppInteractive(page, 30_000, { keepIntro: true });
  await page.getByRole("button", { name: "Hide highlights" }).click();
  await expect(page.locator(".intro__examples")).toBeVisible();
  await page
    .locator(".intro__example", { hasText: "Watch the Arctic ice" })
    .click();
  await expect(page.locator(".stories__title")).toHaveText(
    "Ice returns to the Arctic",
    { timeout: 15_000 }
  );
  await expect(page.locator(".layer-selector__current")).toHaveText(
    "Snow cover"
  );
  await expect(page.locator(".timeline__play")).toHaveClass(/is-playing/, {
    timeout: 15_000,
  });
});

test("a shared link and a query string skip the welcome", async ({ page }) => {
  await page.goto("/#layer=snow&t=2024-01&lat=70&lon=-40&alt=1.6");
  await awaitAppInteractive(page, 30_000, { keepIntro: true });
  await expect(page.locator("#intro")).toBeHidden();
  await expect(page.locator("#time-hint")).toBeHidden();
  await expect(page.locator(".timeline__play")).not.toHaveClass(/is-playing/);

  await page.goto("/?ref=friend");
  await awaitAppInteractive(page, 30_000, { keepIntro: true });
  await expect(page.locator("#intro")).toBeHidden();
});

test("reduced motion shows a still invitation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await watchEvents(page);
  await page.goto("/");
  await awaitAppInteractive(page, 30_000, { keepIntro: true });
  await expect(page.locator("#intro")).toBeVisible();
  await expect(page.locator(".intro__caption")).toContainText("right now");
  await expect(page.locator("#intro-skip")).toHaveText("Close");
  await page.waitForTimeout(2500);
  await expect(page.locator(".timeline__play")).not.toHaveClass(/is-playing/);
  expect(await events(page)).not.toContain("story_autoplay_start");
});

test("a phone welcome keeps 44px targets off the middle of the globe", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await awaitAppInteractive(page, 30_000, { keepIntro: true });
  await expect(page.locator("#intro")).toBeVisible();
  await expect(page.locator(".intro__examples")).toBeHidden();
  await page.getByRole("button", { name: "Hide highlights" }).click();
  await expect(page.locator(".intro__examples")).toBeVisible();

  for (const name of [
    "Close",
    "Houston vs Austin rainfall",
    "Watch the Arctic ice",
    "Then vs now: a fast-growing city",
  ]) {
    const box = await page
      .getByRole("button", { name, exact: true })
      .boundingBox();
    expect(box!.width, name).toBeGreaterThanOrEqual(44);
    expect(box!.height, name).toBeGreaterThanOrEqual(44);
  }

  const introBox = await page.locator("#intro").boundingBox();
  const actions = await page.locator("#actions").boundingBox();
  const dock = await page.locator("#controls").boundingBox();
  // A clear band of the planet stays open between the top controls and the
  // card, and the card stays above the time slider.
  expect(introBox!.y).toBeGreaterThan(actions!.y + actions!.height + 120);
  expect(introBox!.y + introBox!.height).toBeLessThan(dock!.y);
});

test("a short phone keeps Close on screen and off the actions", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await awaitAppInteractive(page, 30_000, { keepIntro: true });
  await expect(page.locator("#intro")).toBeVisible();

  const skip = await page.locator("#intro-skip").boundingBox();
  expect(skip!.y).toBeGreaterThanOrEqual(0);
  expect(skip!.y + skip!.height).toBeLessThanOrEqual(568);
  const hit = await page.evaluate(() => {
    const more = document.querySelector("#more-button")!;
    const r = more.getBoundingClientRect();
    const at = document.elementFromPoint(
      r.left + r.width / 2,
      r.top + r.height / 2
    );
    return at === more || more.contains(at);
  });
  expect(hit, "the welcome card covers the More button").toBe(true);
});

function frames(page: Page, count = 2): Promise<void> {
  return page.evaluate(
    (n) =>
      new Promise<void>((resolve) => {
        const step = (left: number) => {
          if (left <= 0) resolve();
          else requestAnimationFrame(() => step(left - 1));
        };
        step(n);
      }),
    count
  );
}

test("a phone welcome stays flat, and the loading chip stays off the welcome card", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await awaitAppInteractive(page, 30_000, { keepIntro: true });
  await expect(page.locator("#intro")).toBeVisible();

  await page.evaluate(() => {
    const el = document.getElementById("timeline-status");
    if (!el) return;
    const lock = () => {
      if (el.dataset.transient !== "1") el.dataset.transient = "1";
      if (el.textContent !== "Loading imagery…") {
        el.textContent = "Loading imagery…";
      }
    };
    lock();
    new MutationObserver(lock).observe(el, {
      attributes: true,
      childList: true,
      characterData: true,
      subtree: true,
    });
  });

  const chip = await page.evaluate(() => {
    const introEl = document.getElementById("intro");
    const intro = introEl?.getBoundingClientRect();
    const status = document.getElementById("timeline-status");
    const meta = status?.closest(".controls__meta");
    if (!introEl || !intro || !meta) return { hidden: false, onCard: true };
    const hit = document.elementFromPoint(intro.left + 18, intro.bottom - 12);
    return {
      hidden: getComputedStyle(meta).visibility === "hidden",
      onCard: !!hit && (hit === status || !!hit.closest(".controls__meta")),
    };
  });
  expect(chip.hidden).toBe(true);
  expect(chip.onCard).toBe(false);

  // A first visit no longer plays the welcome story, so the globe stays flat.
  expect(await page.evaluate(() => window.__VIEW_PITCH__ ?? 0)).toBeLessThan(1);

  await page.locator("#intro-skip").click();
  await expect(page.locator("#intro")).toBeHidden();
  await expect
    .poll(() => page.evaluate(() => window.__VIEW_PITCH__ ?? 0))
    .toBeLessThan(1);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const lat = Number(
          new URLSearchParams(location.hash.slice(1)).get("lat")
        );
        return Number.isFinite(lat) ? Math.abs(lat) : 90;
      })
    )
    .toBeLessThan(8);

  // Stop lands on the open dock: the colour scale and the plain source
  // name, the same bar a later visit opens with.
  await frames(page);
  await expect(page.locator("#controls")).not.toHaveClass(/is-collapsed/);
  await expect(page.locator("#legend")).toBeVisible();
  await expect(page.locator(".legend__bar")).toBeVisible();
  await expect(page.locator("#time-hint")).toBeHidden();
  const source = page.locator("#provenance");
  await expect(source).toBeVisible();
  await expect(source).toContainText("NASA Terra satellite, monthly");
  await page.locator("#hud-info").click();
  await expect(source).toBeVisible();
  await page.locator("#hud-info").click();
  await expect(source).toContainText("NASA Terra satellite, monthly");

  await page.locator(".tilt-dock__3d").click();
  await expect
    .poll(() => page.evaluate(() => window.__VIEW_PITCH__ ?? 0))
    .toBeGreaterThan(5);
  await expect(page.locator("#controls")).toHaveClass(/is-collapsed/);
  await page.locator("#hud-collapse").click();
  await frames(page);
  await expect(page.locator("#controls")).not.toHaveClass(/is-collapsed/);
  await expect(page.locator("#legend")).toBeVisible();
});

test("closing the welcome on a desktop keeps the view flat", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await awaitAppInteractive(page, 30_000, { keepIntro: true });
  expect(await page.evaluate(() => window.__VIEW_PITCH__ ?? 0)).toBeLessThan(1);
  await page.locator("#intro-skip").click();
  await expect(page.locator("#intro")).toBeHidden();
  await frames(page);
  expect(await page.evaluate(() => window.__VIEW_PITCH__ ?? 0)).toBeLessThan(1);
});
