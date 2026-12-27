import { test, expect } from "@playwright/test";
import { awaitAppInteractive, showWelcome } from "./boot";

test.describe("Batch 7 live QA", () => {
  test("phone welcome stays off the Amazon region card and the chart sits under Explore", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await showWelcome(page);
    await page.goto("/");
    await awaitAppInteractive(page, 30_000, { keepIntro: true });
    await expect(page.locator("#intro")).toBeVisible();

    const draw = page.locator(".draw-button");
    if (!(await draw.isVisible())) {
      await page.locator("#more-button").click();
    }
    await draw.click();
    await page
      .getByRole("button", { name: "Use the Amazon rainforest sample area" })
      .click();
    await expect(page.locator("#probe-panel")).toHaveClass(/is-open/, {
      timeout: 20_000,
    });
    await expect(page.locator("#intro")).toBeHidden();
    await page.getByRole("button", { name: "See the chart" }).click();
    await expect(page.locator("#probe-panel")).not.toHaveClass(
      /is-chart-folded/
    );

    const chart = page.locator("#probe-panel.is-open");
    const explore = page.locator("#explore");
    const chartBox = await chart.boundingBox();
    const exploreBox = await explore.boundingBox();
    expect(chartBox && exploreBox).toBeTruthy();
    expect(chartBox!.y).toBeGreaterThanOrEqual(
      exploreBox!.y + exploreBox!.height - 1
    );

    const sentence = page.locator(".probe__region-sentence");
    await expect
      .poll(async () => (await sentence.textContent()) ?? "", {
        timeout: 20_000,
      })
      .not.toBe("Checking how this area changed over time.");
  });

  test("phone Earth views Close stays on its own row after a scroll", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await awaitAppInteractive(page);
    await page.locator("#more-button").click();
    await page.locator("#map-overlays-link").click();
    await expect(page.locator("#toolbar")).not.toHaveClass(/is-collapsed/);
    await page.locator("#toolbar .toolbar__body").evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    const close = page.getByRole("button", { name: "Close map" });
    await expect(close).toBeVisible();
    const covered = await page.evaluate(() => {
      const button = document.querySelector(".toolbar__handle--close");
      if (!(button instanceof HTMLElement)) return true;
      const box = button.getBoundingClientRect();
      const hit = document.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2
      );
      return !(hit instanceof Node && button.contains(hit));
    });
    expect(covered).toBe(false);
  });

  test("Compare keeps Then and Now clear of the Houston place card", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await awaitAppInteractive(page);
    await page.locator("#discover-open").click();
    await page.locator(".search__input").fill("Houston");
    await page
      .locator(".search__result-name")
      .filter({ hasText: /^Houston$/ })
      .click();
    await expect(page.locator(".searched-place:not(.whats-here)")).toBeVisible({
      timeout: 20_000,
    });
    await page.locator(".compare-button").click();
    await expect(page.locator("#compare-divider")).toHaveClass(/is-visible/);
    await expect(page.locator(".compare-divider__chip--pinned")).toBeVisible();
    await expect(page.locator(".compare-divider__chip--live")).toBeVisible();
    await expect(page.locator(".tilt-dock")).toBeVisible();
    const covered = await page.evaluate(() => {
      const chips = [
        document.querySelector(".compare-divider__chip--pinned"),
        document.querySelector(".compare-divider__chip--live"),
      ];
      const blockers = [
        document.querySelector(".searched-place:not(.whats-here)"),
        document.querySelector("#close-place"),
        document.querySelector(".tilt-dock"),
      ];
      const overlap = (a: DOMRect, b: DOMRect) =>
        !(
          a.right < b.left ||
          a.left > b.right ||
          a.bottom < b.top ||
          a.top > b.bottom
        );
      return chips.some((chip) => {
        if (!(chip instanceof HTMLElement)) return true;
        const box = chip.getBoundingClientRect();
        if (box.width < 2 || box.height < 2) return true;
        return blockers.some((node) => {
          if (!(node instanceof HTMLElement) || node.hidden) return false;
          const style = getComputedStyle(node);
          if (style.display === "none" || style.visibility === "hidden") {
            return false;
          }
          return overlap(box, node.getBoundingClientRect());
        });
      });
    });
    expect(covered).toBe(false);
  });

  test("phone Compare keeps Then and Now clear of the Houston place card", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await awaitAppInteractive(page);
    await page.locator(".search__input").fill("Houston");
    await page
      .locator(".search__result-name")
      .filter({ hasText: /^Houston$/ })
      .click();
    await expect(page.locator(".searched-place:not(.whats-here)")).toBeVisible({
      timeout: 20_000,
    });
    await page.locator("#more-button").click();
    await page.locator(".compare-button").click();
    await expect(page.locator("#compare-divider")).toHaveClass(/is-visible/);
    await expect(page.locator(".searched-place:not(.whats-here)")).toBeHidden();
    await expect(page.locator(".compare-divider__chip--pinned")).toBeVisible();
    await expect(page.locator(".compare-divider__chip--live")).toBeVisible();
  });

  test("Escape closes Compare when no other panel needs it", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await awaitAppInteractive(page);
    await page.locator(".compare-button").click();
    await expect(page.locator("#compare-divider")).toHaveClass(/is-visible/);
    await page.keyboard.press("Escape");
    await expect(page.locator("#compare-divider")).not.toHaveClass(
      /is-visible/
    );
  });
});
