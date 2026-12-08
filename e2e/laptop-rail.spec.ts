import { test, expect, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * A 900px laptop used to hide Borders, Cities, Volcanoes and Earthquakes
 * under the picture grid, and the credit line was one 16px grey run.
 * The picture row scrolls sideways and the layer list is two columns, so
 * those four toggles are on screen at 1440x900 and at 1280x720. The three
 * project links sit on their own row, tall enough to hit.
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

test("picture cards stay one sideways row on a laptop", async ({ page }) => {
  for (const size of [
    { w: 1440, h: 900 },
    { w: 1280, h: 720 },
  ]) {
    await boot(page, size.w, size.h);
    await page.locator(".view-card").nth(7).waitFor();
    const row = await page.locator(".view-cards").evaluate((el) => {
      const rail = el.getBoundingClientRect();
      const cards = [...el.querySelectorAll(".view-card")].map((card) => {
        const box = card.getBoundingClientRect();
        const title = card.querySelector(".view-card__title");
        const blurb = card.querySelector(".view-card__blurb");
        return {
          top: Math.round(box.top),
          fullyInside: box.left >= rail.left - 1 && box.right <= rail.right + 1,
          title: parseFloat(getComputedStyle(title!).fontSize),
          blurb: parseFloat(getComputedStyle(blurb!).fontSize),
        };
      });
      const tops = new Set(cards.map((box) => box.top));
      const actions = [...el.querySelectorAll(".view-card__action")].map(
        (node) => (node.textContent || "").trim()
      );
      return {
        count: cards.length,
        rows: tops.size,
        sideways: el.scrollWidth - el.clientWidth,
        whole: cards.filter((card) => card.fullyInside).length,
        title: cards[0]?.title ?? 0,
        blurb: cards[0]?.blurb ?? 0,
        actions,
      };
    });
    const at = `${size.w}x${size.h}`;
    expect(row.count, at).toBeGreaterThanOrEqual(8);
    expect(row.rows, at).toBe(1);
    expect(row.sideways, at).toBeGreaterThan(20);
    expect(row.whole, at).toBeGreaterThanOrEqual(2);
    expect(row.title, at).toBeGreaterThanOrEqual(13);
    expect(row.blurb, at).toBeGreaterThanOrEqual(12);
    expect(row.actions, at).toContain("Save video");
    expect(row.actions, at).not.toContain("Clip");
    await expect(
      page.getByRole("button", { name: "More pictures" })
    ).toBeVisible();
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
