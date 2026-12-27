import { expect, test, type Page } from "@playwright/test";
import { chooseFromMoreMenu } from "./actions";
import { awaitAppInteractive } from "./boot";

/**
 * Orbit here circles the current ground point. It is not part of the smoke
 * set: the smoke job stays the boot, search, layer, timeline, and phone sheet.
 */

const VIEW = "/#lat=28.6&lon=86.9&alt=0.32&pitch=55&hdg=25";

async function heading(page: Page): Promise<number> {
  return page.evaluate(() => window.__VIEW_HDG__ ?? 0);
}

function turn(from: number, to: number): number {
  let delta = to - from;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  return Math.abs(delta);
}

test("orbit here circles until a drag on the globe stops it", async ({
  page,
}) => {
  await page.goto(VIEW);
  await awaitAppInteractive(page);
  const orbit = page.locator(".tilt-dock__orbit");
  await expect(orbit).toBeVisible();
  await expect(orbit).toHaveText("Orbit here");
  const start = await heading(page);
  await orbit.click();
  await expect(orbit).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(async () => turn(start, await heading(page)), { timeout: 8_000 })
    .toBeGreaterThan(4);

  const canvas = page.locator("#globe");
  const box = await canvas.boundingBox();
  if (!box) throw new Error("no canvas");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 24, y + 8, { steps: 4 });
  await page.mouse.up();
  await expect(orbit).toHaveAttribute("aria-pressed", "false");
  const stopped = await heading(page);
  await page.waitForTimeout(600);
  expect(turn(stopped, await heading(page))).toBeLessThan(2);
});

test("scroll stops an orbit", async ({ page }) => {
  await page.goto(VIEW);
  await awaitAppInteractive(page);
  const orbit = page.locator(".tilt-dock__orbit");
  await orbit.click();
  const start = await heading(page);
  await expect
    .poll(async () => turn(start, await heading(page)), { timeout: 8_000 })
    .toBeGreaterThan(4);
  await page.locator("#globe").hover();
  await page.mouse.wheel(0, 200);
  await expect(orbit).toHaveAttribute("aria-pressed", "false");
  const stopped = await heading(page);
  await page.waitForTimeout(600);
  expect(turn(stopped, await heading(page))).toBeLessThan(2);
});

test("the command bar phrase orbit here starts the circle", async ({
  page,
}) => {
  await page.goto(VIEW);
  await awaitAppInteractive(page);
  const start = await heading(page);
  const input = page.locator(".search__input");
  await input.fill("orbit here");
  // Suggestions stay up until the typed phrase resolves. Enter takes the
  // top row, so wait until that row is this command.
  const row = page.getByRole("option", {
    name: "Orbit here Slowly circle this place",
  });
  await expect(row).toBeVisible();
  await expect(page.getByRole("option", { name: /Go to Everest/ })).toHaveCount(
    0
  );
  await input.press("Enter");
  await expect
    .poll(async () => turn(start, await heading(page)), { timeout: 8_000 })
    .toBeGreaterThan(4);
  await expect(page.locator(".tilt-dock__orbit")).toHaveAttribute(
    "aria-pressed",
    "true"
  );
});

test("the command bar phrase orbit Everest flies there and circles", async ({
  page,
}) => {
  await page.goto(VIEW);
  await awaitAppInteractive(page);
  const input = page.locator(".search__input");
  await input.fill("orbit Everest");
  const row = page.getByRole("option", {
    name: "Orbit Everest Fly there and circle it",
  });
  await expect(row).toBeVisible();
  await input.press("Enter");
  await expect(page.locator(".tilt-dock__orbit")).toHaveAttribute(
    "aria-pressed",
    "true",
    { timeout: 20_000 }
  );
  const start = await heading(page);
  await expect
    .poll(async () => turn(start, await heading(page)), { timeout: 8_000 })
    .toBeGreaterThan(4);
});

test("a clip keeps recording while the view circles", async ({ page }) => {
  await page.goto(VIEW);
  await awaitAppInteractive(page);
  const orbit = page.locator(".tilt-dock__orbit");
  await orbit.click();
  const start = await heading(page);
  await expect
    .poll(async () => turn(start, await heading(page)), { timeout: 8_000 })
    .toBeGreaterThan(4);
  await chooseFromMoreMenu(page, "#clip-link");
  await expect(page.locator(".reader-sheet")).toBeVisible();
  await page.getByRole("button", { name: /Circle this spot/ }).click();
  await expect(page.locator("#timeline")).toHaveClass(/is-recording/);
  const mid = await heading(page);
  await expect
    .poll(async () => turn(mid, await heading(page)), { timeout: 8_000 })
    .toBeGreaterThan(4);
  await expect(orbit).toHaveAttribute("aria-pressed", "true");
  await page.locator(".reader-sheet__cancel").click();
});

test.describe("phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });

  test("the orbit button meets the phone tap size and still circles", async ({
    page,
  }) => {
    await page.goto(VIEW);
    await awaitAppInteractive(page);
    const orbit = page.locator(".tilt-dock__orbit");
    await expect(orbit).toBeVisible();
    const box = await orbit.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
    const start = await heading(page);
    await orbit.tap();
    await expect
      .poll(async () => turn(start, await heading(page)), { timeout: 8_000 })
      .toBeGreaterThan(4);
  });
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("orbit here stays still when reduced motion is on", async ({ page }) => {
    await page.goto(VIEW);
    await awaitAppInteractive(page);
    const start = await heading(page);
    await page.locator(".tilt-dock__orbit").click();
    await expect(page.locator(".announcer")).toContainText("reduced motion");
    await page.waitForTimeout(700);
    expect(turn(start, await heading(page))).toBeLessThan(1);
    await expect(page.locator(".tilt-dock__orbit")).toHaveAttribute(
      "aria-pressed",
      "false"
    );
  });
});

declare global {
  interface Window {
    __VIEW_HDG__?: number;
  }
}
