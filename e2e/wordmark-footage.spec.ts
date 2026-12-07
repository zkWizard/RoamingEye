import { test, expect, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * In light theme the wordmark follows --fg so it stays legible on the pale
 * page. Every other look sets `is-footage` and darkens that backdrop, so the
 * wordmark must switch back to the space-canvas ink.
 */

const LIGHT_INK = "rgb(232, 238, 247)";
const LIGHT_THEME_INK = "rgb(14, 22, 38)";

const DARK_LOOKS = ["night", "noir", "thermal", "crt", "blueprint"] as const;

async function bootWordmark(
  page: Page,
  theme: "light" | "dark",
  hash: string
): Promise<void> {
  await page.addInitScript(
    (t) => localStorage.setItem("roamingeye:theme", t),
    theme
  );
  await page.goto(`/${hash}`);
  await awaitAppInteractive(page);
}

test("light theme keeps dark wordmark in Natural", async ({ page }) => {
  await bootWordmark(page, "light", "");
  await expect(page.locator(".brand")).toHaveCSS("color", LIGHT_THEME_INK);
});

test("light theme switches to light wordmark for a dark look", async ({
  page,
}) => {
  await bootWordmark(page, "light", "#look=night");
  await expect(page.locator(".brand")).toHaveCSS("color", LIGHT_INK);
  await expect
    .poll(async () =>
      page.evaluate(() =>
        document.documentElement.classList.contains("is-footage")
      )
    )
    .toBe(true);
});

test("cinematic finish keeps the light wordmark on a bright globe", async ({
  page,
}) => {
  await bootWordmark(page, "light", "#cine=1");
  await expect(page.locator(".brand")).toHaveCSS("color", LIGHT_THEME_INK);
});

for (const look of DARK_LOOKS) {
  test(`light theme lifts the wordmark for look=${look}`, async ({ page }) => {
    await bootWordmark(page, "light", `#look=${look}`);
    await expect(page.locator(".brand")).toHaveCSS("color", LIGHT_INK);
  });
}
