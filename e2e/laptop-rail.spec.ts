import { test, expect, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * A 900px laptop used to hide Borders, Cities, Volcanoes and Earthquakes
 * under the picture grid, and the credit line was one 16px grey run.
 * The top four pictures sit in two columns and More views holds the rest,
 * so those four toggles are on screen at 1440x900 and at 1280x720. This view
 * sits under the cards and stays inside the panel at 1280x800 and 1280x720.
 * The three project links sit on their own row, tall enough to hit.
 */

const LAYERS = ["Borders", "Cities", "Volcanoes", "Earthquakes"];

async function boot(page: Page, width: number, height: number): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.goto("/");
  await awaitAppInteractive(page);
}

async function layerReach(
  page: Page
): Promise<{ name: string; inView: boolean; hit: string }[]> {
  return page.evaluate((names) => {
    const port = document
      .querySelector("#toolbar-body")!
      .getBoundingClientRect();
    return names.map((name) => {
      const el = [...document.querySelectorAll(".toolbar__item")].find(
        (node) => node.querySelector(".toolbar__label")?.textContent === name
      );
      if (!el) return { name, inView: false, hit: "" };
      const box = el.getBoundingClientRect();
      const target = document.elementFromPoint(
        Math.round(box.left + box.width / 2),
        Math.round(box.top + box.height / 2)
      );
      return {
        name,
        inView: box.top >= port.top - 1 && box.bottom <= port.bottom + 1,
        hit:
          target?.closest(".toolbar__item")?.querySelector(".toolbar__label")
            ?.textContent ?? "",
      };
    });
  }, LAYERS);
}

test("map layers are on screen without scrolling at laptop heights", async ({
  page,
}) => {
  for (const size of [
    { w: 1440, h: 900 },
    { w: 1280, h: 720 },
  ]) {
    await boot(page, size.w, size.h);
    const boxes = await layerReach(page);
    for (const box of boxes) {
      expect(
        box.inView,
        `${box.name} is off screen at ${size.w}x${size.h}`
      ).toBe(true);
      expect(box.hit, `${box.name} is covered at ${size.w}x${size.h}`).toBe(
        box.name
      );
    }
  }
});

test("picture cards show the main views in a two-column grid", async ({
  page,
}) => {
  for (const size of [
    { w: 1440, h: 900 },
    { w: 1280, h: 800 },
  ]) {
    await boot(page, size.w, size.h);
    await page.locator(".view-card").first().waitFor();
    const grid = await page.locator(".view-cards").evaluate((el) => {
      const cards = [...el.querySelectorAll(".view-card")].map((card) => {
        const box = card.getBoundingClientRect();
        const title = card.querySelector(".view-card__title");
        const blurb = card.querySelector(".view-card__blurb");
        const style = getComputedStyle(card);
        return {
          id: card.getAttribute("data-card"),
          titleText: title?.textContent ?? "",
          current: card.classList.contains("is-current"),
          top: Math.round(box.top),
          visible: style.display !== "none" && box.height > 0,
          title: parseFloat(getComputedStyle(title!).fontSize),
          blurb: parseFloat(getComputedStyle(blurb!).fontSize),
          blurbCut:
            (blurb as HTMLElement).scrollWidth >
            (blurb as HTMLElement).clientWidth + 1,
          titleCut:
            (title as HTMLElement).scrollWidth >
            (title as HTMLElement).clientWidth + 1,
        };
      });
      const shown = cards.filter((card) => card.visible);
      const tops = [...new Set(shown.map((box) => box.top))];
      return {
        count: cards.length,
        shown: shown.map((card) => card.titleText),
        current: cards.find((card) => card.current)?.titleText ?? "",
        columns: shown.filter((card) => card.top === shown[0]?.top).length,
        rows: tops.length,
        title: shown[0]?.title ?? 0,
        blurb: shown[0]?.blurb ?? 0,
        cut: shown
          .filter((card) => card.blurbCut)
          .map((card) => card.titleText),
        titleCut: shown
          .filter((card) => card.titleCut)
          .map((card) => card.titleText),
      };
    });
    const at = `${size.w}x${size.h}`;
    expect(grid.count, at).toBeGreaterThanOrEqual(8);
    expect(grid.shown, at).toEqual([
      "Satellite photo",
      "Greenery",
      "Rain & snow",
      "Night lights",
    ]);
    expect(grid.current, at).toBe("Greenery");
    expect(grid.columns, at).toBe(2);
    expect(grid.rows, at).toBe(2);
    expect(grid.cut, at).toEqual([]);
    expect(grid.titleCut, at).toEqual([]);
    await expect(page.locator(".view-cards__actions")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "More views" })
    ).toBeVisible();
    expect(grid.title, at).toBeGreaterThanOrEqual(13);
    expect(grid.blurb, at).toBeGreaterThanOrEqual(12);
    await expect(
      page.getByRole("button", { name: "Save video, Greenery" })
    ).toBeVisible();
    await expect(
      page.locator('.view-card[data-card="green"] .view-card__on')
    ).toBeVisible();
  }
});

test("This view stays inside the panel at laptop heights", async ({ page }) => {
  for (const size of [
    { w: 1280, h: 800 },
    { w: 1280, h: 720 },
  ]) {
    await boot(page, size.w, size.h);
    const row = await page.evaluate(() => {
      const port = document
        .querySelector("#toolbar-body")!
        .getBoundingClientRect();
      const actions = document
        .querySelector(".view-cards__actions")!
        .getBoundingClientRect();
      const cards = document
        .querySelector(".view-cards")!
        .getBoundingClientRect();
      return {
        belowCards: actions.top >= cards.bottom - 1,
        inView:
          actions.top >= port.top - 1 && actions.bottom <= port.bottom + 1,
      };
    });
    const at = `${size.w}x${size.h}`;
    expect(row.belowCards, `This view is not under the cards at ${at}`).toBe(
      true
    );
    expect(row.inView, `This view is clipped at ${at}`).toBe(true);
  }
});

test("Live and Settings stay visible at 1280x800", async ({ page }) => {
  await boot(page, 1280, 800);
  const folds = await page.evaluate(() => {
    const port = document
      .querySelector("#toolbar-body")!
      .getBoundingClientRect();
    return ["Live", "Settings"].map((name) => {
      const el = [...document.querySelectorAll(".toolbar__fold summary")].find(
        (node) => node.textContent?.trim() === name
      );
      if (!el) return { name, inView: false };
      const box = el.getBoundingClientRect();
      return {
        name,
        inView: box.top >= port.top - 1 && box.bottom <= port.bottom + 1,
      };
    });
  });
  for (const fold of folds) {
    expect(fold.inView, `${fold.name} is off screen at 1280x800`).toBe(true);
  }
});

test("project links are a readable row under the citation", async ({
  page,
}) => {
  await boot(page, 1440, 900);
  const links = await page.evaluate(() => {
    const pick = (sel: string) => {
      const el = document.querySelector<HTMLElement>(sel)!;
      const box = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return {
        h: box.height,
        fs: parseFloat(style.fontSize),
        text: (el.textContent || "").trim(),
      };
    };
    return [
      pick("#providers-link"),
      pick('.attribution a[href$="/RoamingEye"]'),
      pick('.attribution a[href*="issues"]'),
    ];
  });
  for (const link of links) {
    expect(link.h, link.text).toBeGreaterThanOrEqual(28);
    expect(link.fs, link.text).toBeGreaterThanOrEqual(13);
  }
  const sentence = await page.locator(".attribution__long").evaluate((el) => {
    const style = getComputedStyle(el);
    return { fs: parseFloat(style.fontSize) };
  });
  expect(sentence.fs).toBeLessThan(13);
});
