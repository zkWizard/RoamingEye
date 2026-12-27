import { test, expect } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * A phone must be able to read what a layer shows, and still reach the
 * dataset and method.
 *
 * The second line of each option is the plain subtitle (`plainLayerSubtitle`),
 * the same string the desktop menu and the view cards use. The catalog
 * description (clear-sky max-value composite, GLDAS Noah, MERRA-2) stays in
 * About and in the Advanced fold of this sheet, because `.legend__caption`
 * hides until the dock details open and a touch screen cannot hover a title.
 *
 * The subtitle is out of flow and the sheet scrolls itself, so the HUD keeps
 * its height. These assert the subtitle is readable, it matches the shared
 * string, the method is still in Advanced, and the panel did not grow.
 */

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("the layer caption is readable without a hover", async ({ page }) => {
    await page.goto("/");
    await awaitAppInteractive(page);

    // Precondition: the legend really does drop it at this width, or this
    // test is asserting a redundancy rather than the fix.
    await expect(
      page.locator(".legend__caption:not(.legend__photo)")
    ).toBeHidden();

    const panelTopBefore = await page.evaluate(
      () =>
        (
          document.querySelector(".controls") as HTMLElement
        ).getBoundingClientRect().top
    );

    await page.locator(".layer-selector__trigger").click();
    const desc = page
      .locator(
        '.layer-selector__option[aria-selected="true"] .layer-selector__option-desc'
      )
      .first();
    await expect(desc).toBeVisible();
    await expect(desc).toHaveText("Where plants are thriving");
    expect((await desc.textContent()) ?? "").not.toContain("\u2014");
    // `title` holds the same plainLayerSubtitle string, so comparing the two
    // pins the visible line to that one source without a second copy here.
    const selected = page
      .locator('.layer-selector__option[aria-selected="true"]')
      .first();
    expect((await desc.textContent())?.trim()).toBe(
      await selected.getAttribute("title")
    );

    // Every layer carries one. The subtitle is not just on the default.
    const options = page.locator(".layer-selector__option");
    const count = await options.count();
    expect(count).toBeGreaterThan(5);
    for (let i = 0; i < count; i += 1) {
      const text = await options
        .nth(i)
        .locator(".layer-selector__option-desc")
        .textContent();
      expect((text ?? "").length).toBeGreaterThan(20);
      expect(text ?? "").not.toContain("\u2014");
    }

    // The method the subtitle no longer carries is still in this sheet.
    await page.locator(".layer-selector__advanced summary").click();
    const advanced = page.locator(".layer-selector__advanced");
    await expect(advanced).toContainText(
      "Clear-sky max-value composite, not a monthly mean"
    );
    await expect(advanced).toContainText("GLDAS Noah land model");
    await expect(advanced).toContainText("MERRA-2 reanalysis");
    expect(await advanced.innerText()).not.toContain("\u2014");

    // The HUD paid nothing for it: the dropdown is out of flow, so the panel
    // that sits over the globe is exactly where it was. This is the assertion
    // that fails if someone "simplifies" this back into the legend.
    const panelTopAfter = await page.evaluate(
      () =>
        (
          document.querySelector(".controls") as HTMLElement
        ).getBoundingClientRect().top
    );
    expect(panelTopAfter).toBe(panelTopBefore);
  });

  test("the option still answers to its own name", async ({ page }) => {
    await page.goto("/");
    await awaitAppInteractive(page);
    await page.locator(".layer-selector__trigger").click();
    // Selecting by label must stay unambiguous now that a second line of text
    // lives inside the button.
    await page.locator(".layer-selector__more > summary").click();
    const terrain = page.locator(".layer-selector__option", {
      hasText: "Land shape",
    });
    await expect(terrain).toHaveCount(1);
    await terrain.click();
    await expect(page.locator(".layer-selector__current")).toHaveText(
      "Land shape"
    );
  });
});

test.describe("desktop", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("the desktop menu uses the same subtitle, and About keeps the method", async ({
    page,
  }) => {
    await page.goto("/");
    await awaitAppInteractive(page);
    await expect(
      page.locator(".legend__caption:not(.legend__photo)")
    ).toBeHidden();
    await page.locator("#hud-info").click();
    await expect(page.locator("#hud-info")).toHaveAttribute(
      "aria-expanded",
      "true"
    );
    const sheet = page.locator(".reader-sheet");
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText("greenest clear day");
    await expect(sheet.getByRole("button", { name: "Close" })).toBeVisible();
    const sheetText = await sheet.innerText();
    expect(sheetText).not.toContain("\u2014");
    expect(sheetText).not.toMatch(/NDVI|MODIS|Dataset id/);
    await expect(
      page.locator(".legend__caption:not(.legend__photo)")
    ).toBeHidden();
    await page.locator(".layer-selector__trigger").click();
    const desc = page.locator(".layer-selector__option-desc").first();
    await expect(desc).toBeVisible();
    await expect(desc).toHaveText("A colour photo of the Earth");
    await expect(page.locator(".view-card__blurb").first()).toHaveText(
      "A colour photo of the Earth"
    );
    await expect(
      page.locator('.view-card[data-card="green"] .view-card__blurb')
    ).toHaveText("Where plants are thriving");
  });
});
