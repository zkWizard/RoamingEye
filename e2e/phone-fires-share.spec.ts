import { test, expect, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * On a phone, Active fires used to draw a dock wider than the screen.
 * The pill read "Satellite..." and the line under it ended at "easy to se".
 * Share view changed its own label to "Link copied!" inside More, and a
 * second pill landed on the next row. The dock sentence stays on screen.
 * A phone copy closes More and shows one toast under the search row. A
 * desktop copy still uses the button pill only.
 */

const PHOTO = "Satellite photo, so the live marks stay easy to see.";

interface Box {
  text: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
  clientWidth: number;
  scrollWidth: number;
  dockLeft: number;
  dockRight: number;
  dockBottom: number;
}

async function box(page: Page, selector: string): Promise<Box> {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    const dock = document.querySelector("#controls");
    if (!(el instanceof HTMLElement) || !(dock instanceof HTMLElement)) {
      throw new Error(`missing ${sel}`);
    }
    const r = el.getBoundingClientRect();
    const d = dock.getBoundingClientRect();
    return {
      text: (el.textContent ?? "").replace(/\s+/g, " ").trim(),
      left: r.left,
      right: r.right,
      top: r.top,
      bottom: r.bottom,
      clientWidth: el.clientWidth,
      scrollWidth: el.scrollWidth,
      dockLeft: d.left,
      dockRight: d.right,
      dockBottom: d.bottom,
    };
  }, selector);
}

function expectInsideDock(found: Box): void {
  expect(found.right).toBeLessThanOrEqual(found.dockRight + 1);
  expect(found.left).toBeGreaterThanOrEqual(found.dockLeft - 1);
  expect(found.bottom).toBeLessThanOrEqual(found.dockBottom + 1);
  expect(found.scrollWidth).toBeLessThanOrEqual(found.clientWidth + 1);
  expect(found.text).not.toContain("\u2014");
}

async function watchAnnouncements(page: Page): Promise<void> {
  await page.evaluate(() => {
    const region = document.querySelector(".announcer");
    if (!region) throw new Error("no announcer region");
    const seen: string[] = [];
    (window as unknown as { __ANNOUNCED__: string[] }).__ANNOUNCED__ = seen;
    new MutationObserver(() => {
      const text = (region.textContent ?? "").trim();
      if (text && seen[seen.length - 1] !== text) seen.push(text);
    }).observe(region, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  });
}

const announced = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { __ANNOUNCED__: string[] }).__ANNOUNCED__
  );

async function useTheme(page: Page, theme: "dark" | "light"): Promise<void> {
  await page.addInitScript((mode) => {
    localStorage.setItem("roamingeye:theme", mode);
  }, theme);
}

test.describe("phone dock sentences", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  for (const theme of ["dark", "light"] as const) {
    test(`Active fires keeps the pill and the sentence on screen in ${theme}`, async ({
      page,
    }) => {
      await useTheme(page, theme);
      await page.goto("/#do=layer:fires");
      await awaitAppInteractive(page);
      await expect(page.locator(".legend__photo")).toHaveText(PHOTO, {
        timeout: 20_000,
      });
      await expect(page.locator(".layer-selector__current")).toHaveText(
        "Satellite photo"
      );

      const pill = await box(page, ".layer-selector__current");
      const note = await box(page, ".legend__photo");
      const date = await box(page, ".timeline__readout");
      const source = await box(page, "#provenance");
      expectInsideDock(pill);
      expectInsideDock(note);
      expectInsideDock(date);
      expectInsideDock(source);
      expect(pill.text).toBe("Satellite photo");
      expect(note.text).toBe(PHOTO);
      expect(date.text.length).toBeGreaterThan(2);
      expect(source.text.length).toBeGreaterThan(8);
    });
  }

  test("quake keys stay inside the dock", async ({ page }) => {
    await page.goto("/#do=layer:quakes");
    await awaitAppInteractive(page);
    await expect(page.locator(".legend__photo")).toHaveText(PHOTO, {
      timeout: 20_000,
    });
    await expect(page.locator(".legend__keys")).toContainText("How deep", {
      timeout: 30_000,
    });
    await expect(page.locator(".legend__keys")).toContainText("How strong");
    expectInsideDock(await box(page, ".layer-selector__current"));
    expectInsideDock(await box(page, ".legend__photo"));
    expectInsideDock(await box(page, ".legend__keys"));
    expectInsideDock(await box(page, ".timeline__readout"));
    expectInsideDock(await box(page, "#provenance"));
  });

  test("the wind sentence stays on the phone", async ({ page }) => {
    await page.goto("/#do=layer:wind");
    await awaitAppInteractive(page);
    const readout = page.locator(".weather-readout");
    await expect(readout).toBeVisible({ timeout: 30_000 });
    await expect
      .poll(async () => (await readout.textContent()) ?? "", {
        timeout: 20_000,
      })
      .toMatch(/miles an hour|Almost no wind|No wind/);
    const wind = await box(page, ".weather-readout");
    expect(wind.right).toBeLessThanOrEqual(390 + 1);
    expect(wind.left).toBeGreaterThanOrEqual(-1);
    expect(wind.scrollWidth).toBeLessThanOrEqual(wind.clientWidth + 1);
    expect(wind.text).not.toContain("\u2014");
    expectInsideDock(await box(page, ".legend__photo"));
    expectInsideDock(await box(page, ".layer-selector__current"));
    expectInsideDock(await box(page, "#provenance"));
  });

  test("storm notes stay on the phone", async ({ page }) => {
    await page.goto("/#do=layer:cyclones");
    await awaitAppInteractive(page);
    const storm = page.locator(".live-key");
    await expect(storm).toBeVisible({ timeout: 30_000 });
    await expect(storm).toContainText("The gold line is the path so far.");
    await expect(storm).toContainText("The pale area is where it may go next.");
    const lines = page.locator(".live-key__line");
    const count = await lines.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i += 1) {
      const line = await lines.nth(i).evaluate((el) => {
        const r = el.getBoundingClientRect();
        return {
          right: r.right,
          left: r.left,
          clientWidth: (el as HTMLElement).clientWidth,
          scrollWidth: (el as HTMLElement).scrollWidth,
          text: (el.textContent ?? "").trim(),
        };
      });
      expect(line.left).toBeGreaterThanOrEqual(-1);
      expect(line.right).toBeLessThanOrEqual(390 + 1);
      expect(line.scrollWidth).toBeLessThanOrEqual(line.clientWidth + 1);
      expect(line.text).not.toContain("\u2014");
    }
    expectInsideDock(await box(page, ".legend__photo"));
    expectInsideDock(await box(page, ".layer-selector__current"));
    expectInsideDock(await box(page, "#provenance"));
  });

  test("the greenery dock and border note stay inside the phone", async ({
    page,
  }) => {
    await page.goto("/");
    await awaitAppInteractive(page);
    await expect(page.locator(".layer-selector__current")).toHaveText(
      "Greenery"
    );
    expectInsideDock(await box(page, ".layer-selector__current"));
    expectInsideDock(await box(page, "#provenance"));
    expectInsideDock(await box(page, ".timeline__readout"));
    const borders = page.locator(".legend__keys");
    await expect(borders).toContainText("Country borders and coasts");
    expectInsideDock(await box(page, ".legend__keys"));
  });
});

test.describe("phone share confirmation", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    permissions: ["clipboard-read", "clipboard-write"],
  });

  for (const theme of ["dark", "light"] as const) {
    test(`Share view shows Link copied on the page in ${theme}`, async ({
      page,
    }) => {
      await useTheme(page, theme);
      await page.goto("/");
      await awaitAppInteractive(page);
      await watchAnnouncements(page);
      await page.locator("#more-button").click();
      const button = page.locator(".share-button");
      await expect(button).toBeVisible();
      await button.click();

      const toast = page.locator(".share-toast");
      await expect(toast).toBeVisible();
      await expect(toast).toHaveText("Link copied!");
      await expect(toast).toHaveAttribute("aria-hidden", "true");
      await expect(page.locator("#more-menu")).toBeHidden();
      await expect(page.locator("#more-button")).toHaveAttribute(
        "aria-expanded",
        "false"
      );
      await expect(button.locator(".share-button__label")).toHaveText(
        "Share view"
      );
      const paint = await toast.evaluate((el) => {
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        const previous = (el as HTMLElement).style.pointerEvents;
        (el as HTMLElement).style.pointerEvents = "auto";
        const hit = document.elementFromPoint(
          rect.left + rect.width / 2,
          rect.top + rect.height / 2
        );
        (el as HTMLElement).style.pointerEvents = previous;
        const channels = (value: string) =>
          (value.match(/\d+/g) ?? []).slice(0, 3).map(Number);
        const visibleCopied = Array.from(
          document.querySelectorAll("body *")
        ).filter((node) => {
          if (!(node instanceof HTMLElement) || node.children.length > 0) {
            return false;
          }
          if (!(node.textContent ?? "").includes("Link copied!")) return false;
          const nodeStyle = getComputedStyle(node);
          if (
            nodeStyle.display === "none" ||
            nodeStyle.visibility === "hidden"
          ) {
            return false;
          }
          const box = node.getBoundingClientRect();
          return box.width > 0 && box.height > 0;
        }).length;
        const search = document.querySelector(".search");
        const more = document.querySelector("#more-button");
        const bottom = (node: Element | null) =>
          node instanceof HTMLElement ? node.getBoundingClientRect().bottom : 0;
        return {
          onTop: hit === el || el.contains(hit),
          color: channels(style.color),
          background: channels(style.backgroundColor),
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
          visibleCopied,
          chromeBottom: Math.max(bottom(search), bottom(more)),
        };
      });
      expect(paint.onTop).toBe(true);
      expect(paint.visibleCopied).toBe(1);
      expect(paint.top).toBeGreaterThanOrEqual(paint.chromeBottom + 8);
      expect(paint.left).toBeGreaterThanOrEqual(0);
      expect(paint.top).toBeGreaterThanOrEqual(0);
      expect(paint.right).toBeLessThanOrEqual(390 + 1);
      expect(paint.bottom).toBeLessThanOrEqual(844 + 1);
      const ink = paint.color.reduce((sum, n) => sum + n, 0);
      const plate = paint.background.reduce((sum, n) => sum + n, 0);
      if (theme === "dark") {
        expect(plate).toBeGreaterThan(ink);
      } else {
        expect(ink).toBeGreaterThan(plate);
      }
      expect(await announced(page)).toEqual(["Link copied"]);
    });
  }
});

test.describe("desktop share confirmation", () => {
  test.use({
    viewport: { width: 1440, height: 900 },
    permissions: ["clipboard-read", "clipboard-write"],
  });

  for (const theme of ["dark", "light"] as const) {
    test(`the button pill is the confirmation in ${theme}`, async ({
      page,
    }) => {
      await useTheme(page, theme);
      await page.goto("/");
      await awaitAppInteractive(page);
      await watchAnnouncements(page);
      const button = page.locator(".share-button");
      await expect(button).toBeVisible();
      await button.click();
      await expect(button.locator(".share-button__label")).toHaveText(
        "Link copied!"
      );
      await expect(page.locator(".share-toast")).toBeHidden();
      expect(await announced(page)).toEqual(["Link copied"]);
    });
  }
});
