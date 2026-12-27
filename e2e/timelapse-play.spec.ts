import { test, expect, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * The time-lapse: Play offers a monthly choice, then runs the record.
 *
 * A monthly layer can watch the same month across the years, or the last two
 * years month by month. Playback holds on a picture until it is on screen, so
 * the date never names a picture the globe is not showing yet. Yearly layers
 * play the full record. Daily rain still replays the recent days.
 */

const START = "/#layer=ndvi&t=2024-01&lat=8.00&lon=-72.00&alt=2.20";

const readout = (page: Page) => page.locator(".timeline__readout");
const play = (page: Page) => page.locator(".timeline__play");
const stage = (page: Page) => page.locator(".play-stage");

async function openPlayChoice(page: Page): Promise<void> {
  await play(page).click();
  await expect(
    page.getByRole("button", { name: "Watch the years change" })
  ).toBeVisible();
}

async function startSeasons(page: Page): Promise<void> {
  await openPlayChoice(page);
  await page.getByRole("button", { name: "Watch the seasons" }).click();
  await expect(play(page)).toHaveAttribute("aria-label", "Pause (P)");
  await expect(page.locator(".play-choice")).toBeHidden();
}

async function startYears(page: Page): Promise<void> {
  await openPlayChoice(page);
  await page.getByRole("button", { name: "Watch the years change" }).click();
  await expect(play(page)).toHaveAttribute("aria-label", "Pause (P)");
  await expect(page.locator(".play-choice")).toBeHidden();
}

test("plays forward, and stops when asked", async ({ page }) => {
  await page.goto(START);
  await awaitAppInteractive(page);
  await expect(readout(page)).toHaveText("Jan 2024");
  await expect(play(page)).toHaveAttribute("aria-label", "Play (P)");

  await startSeasons(page);
  await expect(readout(page)).not.toHaveText("Jan 2024", { timeout: 20_000 });
  await expect(stage(page)).toBeVisible();
  await expect(page.locator(".play-stage__line")).toContainText(
    "Month by month"
  );

  // P, from anywhere but a text field.
  await page.locator("body").press("p");
  await expect(play(page)).toHaveAttribute("aria-label", "Play (P)");
  const held = await readout(page).textContent();
  await page.waitForTimeout(1500);
  await expect(readout(page)).toHaveText(held ?? "");

  // Play after a pause continues from the month on screen.
  await play(page).click();
  await expect(play(page)).toHaveClass(/is-playing/);
  await expect(page.locator(".play-choice")).toBeHidden();
  await expect(readout(page)).not.toHaveText(held ?? "", { timeout: 20_000 });

  const track = page.locator(".timeline__track");
  await track.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(play(page)).not.toHaveClass(/is-playing/);
});

test("played at the newest month, years starts at the first published year", async ({
  page,
}) => {
  await page.goto("/#layer=ndvi&lat=8.00&lon=-72.00&alt=2.20");
  await awaitAppInteractive(page);
  const newest = await readout(page).textContent();

  await startYears(page);
  // The date stays on the newest year until the first picture lands, then
  // holds that year long enough to read. Wait for 2000 itself.
  await expect(page.locator(".play-stage__date")).toHaveText("2000", {
    timeout: 20_000,
  });
  await expect(page.locator(".play-stage__line")).toHaveText(
    /Every \w+, 2000 to 202|^\w+, 2000 to 202/
  );
  await expect(readout(page)).not.toHaveText(newest ?? "");
  await play(page).click();
});

test("played at the newest month, seasons starts a couple of years back", async ({
  page,
}) => {
  await page.goto("/#layer=ndvi&lat=8.00&lon=-72.00&alt=2.20");
  await awaitAppInteractive(page);
  const newest = await readout(page).textContent();

  await startSeasons(page);
  await expect(readout(page)).toHaveText(/202[4-6]/);
  await expect(readout(page)).not.toHaveText(newest ?? "");
  await expect(readout(page)).not.toHaveText(/2000/);
  await play(page).click();
});

test("seasons from a month near the end still covers about two years", async ({
  page,
}) => {
  await page.goto("/#layer=ndvi&t=2026-09&lat=8.00&lon=-72.00&alt=2.20");
  await awaitAppInteractive(page);
  await startSeasons(page);
  await expect(readout(page)).toHaveText(/2024/, { timeout: 20_000 });
  await play(page).click();
});

test("holds on a month until its imagery is on screen", async ({ page }) => {
  // March 2022's imagery is held at the network until released, so neither its
  // prefetched preview nor its full load can arrive. Seasons from Feb 2024
  // starts about two years back, so February 2022 is the held month.
  let release: () => void = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(
    (url) =>
      url.pathname.endsWith("wms.cgi") &&
      (url.searchParams.get("TIME") ?? "").startsWith("2022-03"),
    async (route) => {
      await released;
      await route.continue().catch(() => {});
    }
  );

  await page.goto("/#layer=ndvi&t=2024-02&lat=8.00&lon=-72.00&alt=2.20");
  await awaitAppInteractive(page);

  await startSeasons(page);
  await expect(play(page)).toHaveClass(/is-playing/);
  await expect(readout(page)).toHaveText("Feb 2022", { timeout: 20_000 });
  // The date stays on February while March is still loading.
  await page.waitForTimeout(3000);
  await expect(readout(page)).toHaveText("Feb 2022");
  await expect(page.locator(".play-stage__date")).toHaveText("February 2022");

  release();
  // March can land and move on within one beat, so wait until the date leaves
  // February rather than catching March for a single frame.
  await expect(readout(page)).not.toHaveText("Feb 2022", { timeout: 20_000 });
  await play(page).click();
  await expect(readout(page)).not.toHaveText("Feb 2022");
});

test("when a years run ends, Play again stays on the newest frame", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto("/#layer=ndvi&lat=8.00&lon=-72.00&alt=2.20");
  await awaitAppInteractive(page);
  const newest = await readout(page).textContent();
  await startYears(page);
  await expect(page.locator(".play-stage__again")).toBeVisible({
    timeout: 60_000,
  });
  await expect(readout(page)).toHaveText(newest ?? "");
  await expect(play(page)).toHaveAttribute("aria-label", "Play again (P)");
  await page.locator(".play-stage__again").click();
  await expect(play(page)).toHaveAttribute("aria-label", "Pause (P)");
  await play(page).click();
});

test("pausing a years run and pressing Play continues from that year", async ({
  page,
}) => {
  await page.goto("/#layer=ndvi&lat=8.00&lon=-72.00&alt=2.20");
  await awaitAppInteractive(page);
  await startYears(page);
  await expect(page.locator(".play-stage__date")).toHaveText(/200[2-9]|201\d/, {
    timeout: 20_000,
  });
  await play(page).click();
  const paused = await page.locator(".play-stage__date").textContent();
  await play(page).click();
  await expect(play(page)).toHaveAttribute("aria-label", "Pause (P)");
  await expect(page.locator(".play-choice")).toBeHidden();
  await expect(page.locator(".play-stage__date")).not.toHaveText("2000");
  if (paused) {
    await expect(page.locator(".play-stage__date")).not.toHaveText("2001");
  }
  await play(page).click();
});

test("a yearly layer plays from the first year", async ({ page }) => {
  await page.goto("/#layer=landcover&lat=8.00&lon=-72.00&alt=2.20");
  await awaitAppInteractive(page);
  await play(page).click();
  await expect(play(page)).toHaveAttribute("aria-label", "Pause (P)");
  await expect(page.locator(".play-choice")).toBeHidden();
  await expect(page.locator(".play-stage__line")).toHaveText(
    /Every year from 2001 to 202/
  );
  await expect(readout(page)).toHaveText(/2001|2002/, { timeout: 20_000 });
  await play(page).click();
});

test("daily rain still replays the recent days", async ({ page }) => {
  await page.goto("/#layer=precip&lat=8.00&lon=-72.00&alt=2.20");
  await awaitAppInteractive(page);
  const newest = await readout(page).textContent();
  await play(page).click();
  await expect(play(page)).toHaveAttribute("aria-label", "Pause (P)");
  await expect(page.locator(".play-choice")).toBeHidden();
  await expect(page.locator(".play-stage__line")).toContainText("Day by day");
  await expect(readout(page)).not.toHaveText(newest ?? "", { timeout: 20_000 });
  await expect(readout(page)).not.toHaveText(/2000/);
  await play(page).click();
});

test("terrain does not offer a playback choice", async ({ page }) => {
  await page.goto("/#layer=terrain&lat=8.00&lon=-72.00&alt=2.20");
  await awaitAppInteractive(page);
  await expect(play(page)).toHaveAttribute("aria-disabled", "true");
  await expect(play(page)).toHaveAttribute(
    "aria-label",
    "This picture stays the same"
  );
  await play(page).click({ force: true });
  await expect(page.locator(".play-choice")).toBeHidden();
  await expect(play(page)).not.toHaveClass(/is-playing/);
});

test("the playing date stays clear of the camera buttons and the picker", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#layer=ndvi&lat=8.00&lon=-72.00&alt=2.20");
  await awaitAppInteractive(page);
  await startYears(page);
  await expect(stage(page)).toBeVisible();

  const overlap = await page.evaluate(() => {
    const box = (sel: string) =>
      document.querySelector(sel)?.getBoundingClientRect();
    const hit = (a?: DOMRect, b?: DOMRect) =>
      !!a &&
      !!b &&
      a.left < b.right &&
      a.right > b.left &&
      a.top < b.bottom &&
      a.bottom > b.top;
    const stageBox = box(".play-stage");
    return {
      camera: hit(stageBox, box(".tilt-dock")),
      picker: hit(stageBox, box(".toolbar")),
      dock: hit(stageBox, box("#controls")),
    };
  });
  expect(overlap.camera).toBe(false);
  expect(overlap.picker).toBe(false);
  expect(overlap.dock).toBe(false);
  await play(page).click();
});
