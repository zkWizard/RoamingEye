import { test, expect } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * The layer button used to announce only the layer name ("Greenness"), so a
 * screen reader user could not tell it was the data-layer control. The spoken
 * name now says what it is, and still contains the words on the button.
 */

test("the layer button names itself and the current layer", async ({
  page,
}) => {
  await page.goto("/");
  await awaitAppInteractive(page);

  const trigger = page.locator(".layer-selector__trigger");
  await expect(trigger).toHaveAccessibleName("Data layer: Greenness");
  await expect(trigger.locator(".layer-selector__current")).toHaveText(
    "Greenness"
  );
  await expect(trigger).toHaveAttribute("aria-controls", "layer-selector-list");

  await trigger.click();
  await expect(
    page.locator('.layer-selector__option[aria-selected="true"]')
  ).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");

  await expect(trigger).toHaveAccessibleName("Data layer: Lush vegetation");
  await expect(trigger.locator(".layer-selector__current")).toHaveText(
    "Lush vegetation"
  );
  await expect(page.locator(".layer-selector__panel")).not.toHaveClass(
    /is-open/
  );
  await expect(trigger).toBeFocused();
});
