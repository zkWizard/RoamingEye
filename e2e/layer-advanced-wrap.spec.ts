import { test, expect, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * Dataset ids in the Advanced fold have no spaces. On a phone the longest
 * ones ran past the panel padding (Ocean temperature was 400px of text in a
 * 301px line) and the panel scrolled sideways. The lines wrap inside the
 * panel, and the list only moves up and down.
 */

async function openAdvanced(page: Page): Promise<void> {
  await page.goto("/");
  await awaitAppInteractive(page);
  await page.locator(".layer-selector__trigger").click();
  await page.locator(".layer-selector__advanced summary").click();
  await expect(
    page.locator(".layer-selector__advanced-line").first()
  ).toBeVisible();
}

async function assertLinesFit(page: Page): Promise<void> {
  const fit = await page.evaluate(() => {
    const panel = document.querySelector<HTMLElement>(
      ".layer-selector__panel"
    )!;
    const lines = [
      ...panel.querySelectorAll<HTMLElement>(".layer-selector__advanced-line"),
    ].map((line) => ({
      text: (line.textContent ?? "").trim(),
      clientWidth: line.clientWidth,
      scrollWidth: line.scrollWidth,
    }));
    return {
      panelClient: panel.clientWidth,
      panelScroll: panel.scrollWidth,
      lines,
    };
  });
  expect(fit.lines.length).toBeGreaterThan(5);
  for (const line of fit.lines) {
    expect(line.scrollWidth, line.text).toBeLessThanOrEqual(line.clientWidth);
  }
  expect(fit.panelScroll).toBeLessThanOrEqual(fit.panelClient);
}

test.describe("phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  });

  test("advanced dataset ids stay inside the layer panel", async ({ page }) => {
    await openAdvanced(page);
    await assertLinesFit(page);
  });
});

test.describe("desktop", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("advanced dataset ids stay inside the layer panel", async ({ page }) => {
    await openAdvanced(page);
    await assertLinesFit(page);
  });
});
