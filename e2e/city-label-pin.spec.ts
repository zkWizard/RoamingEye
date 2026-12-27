import { expect, test } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * After a search the pin and the camera sit on the globe latitude. The big
 * city name has to land on that same point. A geodetic placement sits about
 * 20 km north, which is well over a hundred pixels at this zoom.
 *
 * A city search now lands close and tilted, and the big name hands off to
 * the street labels. Level the camera, zoom out until that name is back,
 * then check the name still sits on the pin.
 */
test("the Tokyo city label sits on the search pin", async ({ page }) => {
  await page.goto("/#do=fly:tokyo");
  await awaitAppInteractive(page);

  await expect
    .poll(
      async () => {
        const hash = await page.evaluate(() => location.hash);
        const params = new URLSearchParams(hash.slice(1));
        const lat = Number(params.get("lat"));
        const lon = Number(params.get("lon"));
        return Math.abs(lon - 139.7495) < 0.05 && Math.abs(lat - 35.505) < 0.05;
      },
      { timeout: 20_000 }
    )
    .toBe(true);

  const cities = page.locator('.toolbar__item[title="Cities"]');
  if ((await cities.getAttribute("aria-pressed")) !== "true") {
    await cities.click();
  }

  const label = page.locator(".city-label", { hasText: /^Tokyo$/ });
  await page.locator("#globe").focus();
  await expect(async () => {
    const tilted =
      (await page.locator(".tilt-dock__3d").getAttribute("aria-pressed")) ===
      "true";
    if (tilted) {
      await page.locator(".tilt-dock__3d").click();
      await expect(page.locator(".tilt-dock__3d")).toHaveAttribute(
        "aria-pressed",
        "false"
      );
      await page.locator("#globe").focus();
    }
    if (!(await label.isVisible())) {
      const alt = Number(
        new URLSearchParams(
          (await page.evaluate(() => location.hash)).slice(1)
        ).get("alt")
      );
      expect(alt, "still inside the close city view").toBeLessThan(2.5);
      await page.keyboard.press("Minus");
    }
    await expect(label).toBeVisible({ timeout: 500 });
    expect(
      new URLSearchParams(
        (await page.evaluate(() => location.hash)).slice(1)
      ).has("pitch")
    ).toBe(false);
  }).toPass({ timeout: 20_000 });

  // The name is drawn above its anchor. Recover that anchor and compare it
  // to the centre of the globe canvas. With the camera looking straight down
  // the city's ray, that centre is the pin.
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const el = [
            ...document.querySelectorAll<HTMLElement>(".city-label"),
          ].find((node) => node.textContent === "Tokyo" && !node.hidden);
          const globe = document
            .querySelector("#globe")
            ?.getBoundingClientRect();
          if (!el || !globe || globe.width < 10 || globe.height < 10) {
            return Number.POSITIVE_INFINITY;
          }
          const box = el.getBoundingClientRect();
          const anchorX = box.x + box.width / 2;
          const anchorY = box.y + box.height * 1.3;
          return Math.hypot(
            anchorX - (globe.left + globe.width / 2),
            anchorY - (globe.top + globe.height / 2)
          );
        }),
      { timeout: 10_000 }
    )
    .toBeLessThan(40);
});
