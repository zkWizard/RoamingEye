import { expect, test } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * After a search the pin and the camera sit on the globe latitude. The big
 * city name has to land on that same point. A geodetic placement sits about
 * 20 km north, which is well over a hundred pixels at this zoom.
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

  const label = page.locator(".city-label", { hasText: /^Tokyo$/ });
  await expect(label).toBeVisible({ timeout: 20_000 });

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
