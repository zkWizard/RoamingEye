import { test, expect } from "@playwright/test";
import { awaitAppInteractive, showWelcome } from "./boot";

/**
 * The explore row is a strip of tappable highlights. It must not cover
 * the middle of the globe, and Hide must take it away.
 */

function centreInside(
  cover: { x: number; y: number; width: number; height: number } | null,
  target: { x: number; y: number; width: number; height: number } | null
): boolean {
  if (!cover || !target) return false;
  const cx = target.x + target.width / 2;
  const cy = target.y + target.height / 2;
  return (
    cover.x <= cx &&
    cx <= cover.x + cover.width &&
    cover.y <= cy &&
    cy <= cover.y + cover.height
  );
}

test("a visit offers sunrise, and Hide puts the row away", async ({ page }) => {
  await page.goto("/");
  await awaitAppInteractive(page);
  const explore = page.locator("#explore");
  await expect(explore).toBeVisible();
  await expect(
    explore.getByRole("button", { name: "Sunrise now" })
  ).toBeVisible();
  await expect(explore.locator(".explore__line")).toHaveText(
    "Drag the Earth to look around."
  );

  const exploreBox = await explore.boundingBox();
  const globe = await page.locator("#globe").boundingBox();
  expect(centreInside(exploreBox, globe)).toBe(false);

  await explore.getByRole("button", { name: "Hide highlights" }).click();
  await expect(explore).toBeHidden();
});

test("a highlight flies there and says what you are seeing", async ({
  page,
}) => {
  await page.goto("/");
  await awaitAppInteractive(page);
  const chip = page.getByRole("button", { name: "Sunrise now" });
  await expect(chip).toBeVisible();
  await chip.click();
  await expect(page.locator(".explore__line")).toHaveText(
    "Day is on one side of this line and night is on the other."
  );
  await expect(chip).toHaveAttribute("aria-pressed", "true");
});

test("the first-visit card and the row leave Skip tappable", async ({
  page,
}) => {
  await showWelcome(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await awaitAppInteractive(page, 30_000, { keepIntro: true });
  const explore = page.locator("#explore");
  const skip = page.locator("#intro-skip");
  await expect(explore).toBeVisible();
  await expect(skip).toBeVisible();
  await expect(page.locator(".intro__examples")).toBeHidden();
  for (const name of [
    "Houston vs Austin rainfall",
    "Watch the Arctic ice",
    "Then vs now: a fast-growing city",
  ]) {
    await expect(page.getByRole("button", { name })).toBeHidden();
  }
  const introBox = await page.locator("#intro").boundingBox();
  expect(introBox).not.toBeNull();
  expect(introBox!.height).toBeLessThan(88);
  const chipBox = await page.locator(".explore__chip").first().boundingBox();
  const hideBox = await page.locator(".explore__hide").boundingBox();
  const searchBox = await page.locator(".search__field").boundingBox();
  expect(chipBox).not.toBeNull();
  expect(hideBox).not.toBeNull();
  expect(searchBox).not.toBeNull();
  expect(chipBox!.y).toBeGreaterThanOrEqual(
    searchBox!.y + searchBox!.height + 6
  );
  expect(Math.abs((chipBox?.y ?? 0) - (hideBox?.y ?? 0))).toBeLessThan(16);
  const searchHit = await page.evaluate(() => {
    const field = document.querySelector(".search__field");
    if (!field) return "";
    const box = field.getBoundingClientRect();
    const top = document.elementFromPoint(
      box.x + box.width / 2,
      box.y + box.height / 2
    );
    return top instanceof Element
      ? top.closest(".search__field")
        ? "search"
        : top.className
      : "";
  });
  expect(searchHit).toBe("search");
  const skipBox = await skip.boundingBox();
  expect(skipBox).not.toBeNull();
  const hit = await page.evaluate(() => {
    const button = document.querySelector("#intro-skip");
    if (!button) return "";
    const box = button.getBoundingClientRect();
    const top = document.elementFromPoint(
      box.x + box.width / 2,
      box.y + box.height / 2
    );
    return top instanceof Element ? top.id : "";
  });
  expect(hit).toBe("intro-skip");
  const globe = await page.locator("#globe").boundingBox();
  expect(centreInside(await explore.boundingBox(), globe)).toBe(false);
});

test("phone Hide stays clear of the Countries chip", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await awaitAppInteractive(page);
  const explore = page.locator("#explore");
  await expect(explore).toBeVisible();
  const countries = page.locator("#explore-countries");
  await expect(countries).toBeVisible({ timeout: 20_000 });
  await expect(
    explore.getByRole("button", { name: "Hide highlights" })
  ).toBeVisible();
  await expect
    .poll(async () => page.locator(".explore__chip").count())
    .toBeGreaterThan(2);
  await expect(countries).toBeVisible();
  const firstChip = await page.locator(".explore__chip").first().textContent();
  expect(firstChip).toBe("Countries");
  const overlap = await page.evaluate(() => {
    const hide = document.querySelector(".explore__hide");
    const chips = [...document.querySelectorAll<HTMLElement>(".explore__chip")];
    if (!(hide instanceof HTMLElement)) return "missing-hide";
    const hideBox = hide.getBoundingClientRect();
    const chipsBox = document
      .querySelector(".explore__chips")
      ?.getBoundingClientRect();
    if (!chipsBox) return "missing-chips";
    if (chipsBox.right > hideBox.left + 1) return "chips-under-hide";
    for (const chip of chips) {
      const box = chip.getBoundingClientRect();
      const visibleLeft = Math.max(box.left, chipsBox.left);
      const visibleRight = Math.min(box.right, chipsBox.right);
      if (visibleRight - visibleLeft < 8) continue;
      const hit = !(
        visibleRight <= hideBox.left + 1 ||
        visibleLeft >= hideBox.right - 1 ||
        box.bottom <= hideBox.top + 1 ||
        box.top >= hideBox.bottom - 1
      );
      if (hit) return chip.textContent ?? "chip";
    }
    return "";
  });
  expect(overlap).toBe("");
  await expect(countries).toBeVisible();
  const countriesBox = await countries.boundingBox();
  const hideBox = await page.locator(".explore__hide").boundingBox();
  expect(countriesBox).not.toBeNull();
  expect(hideBox).not.toBeNull();
  expect(countriesBox!.x + countriesBox!.width).toBeLessThanOrEqual(
    hideBox!.x + 1
  );
  expect(countriesBox!.width).toBeGreaterThan(70);
  expect(countriesBox!.x).toBeGreaterThan(0);
});

test("phone Explore shows Sunrise now without a chopped peek", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await awaitAppInteractive(page);
  const explore = page.locator("#explore");
  await expect(explore).toBeVisible();
  await expect(page.locator("#explore-countries")).toBeVisible({
    timeout: 20_000,
  });
  await expect
    .poll(async () => page.locator(".explore__chip").count())
    .toBeGreaterThan(2);
  const sunrise = explore.getByRole("button", { name: "Sunrise now" });
  await expect(sunrise).toBeVisible();
  const layout = await page.evaluate(() => {
    const hide = document.querySelector(".explore__hide");
    const rail = document.querySelector(".explore__chips");
    const chip = [...document.querySelectorAll(".explore__chip")].find(
      (el) => el.textContent === "Sunrise now"
    );
    if (
      !(hide instanceof HTMLElement) ||
      !(rail instanceof HTMLElement) ||
      !(chip instanceof HTMLElement)
    ) {
      return { ok: false, reason: "missing" };
    }
    const hideBox = hide.getBoundingClientRect();
    const railBox = rail.getBoundingClientRect();
    const chipBox = chip.getBoundingClientRect();
    const fullyInRail =
      chipBox.left >= railBox.left - 1 && chipBox.right <= railBox.right + 1;
    const clearOfHide = chipBox.right <= hideBox.left - 4;
    const chopped =
      chipBox.left < railBox.right &&
      chipBox.right > railBox.left &&
      (chipBox.left < railBox.left - 1 || chipBox.right > railBox.right + 1);
    return {
      ok: fullyInRail && clearOfHide && !chopped,
      fullyInRail,
      clearOfHide,
      chopped,
      chipRight: chipBox.right,
      railRight: railBox.right,
      hideLeft: hideBox.left,
      labels: [...document.querySelectorAll(".explore__chip")].map(
        (el) => el.textContent
      ),
    };
  });
  expect(layout.labels?.some((label) => label?.startsWith("Fires in "))).toBe(
    true
  );
  expect(layout, JSON.stringify(layout)).toMatchObject({ ok: true });
});

test("the phone drag hint stays clear of Orbit here", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await awaitAppInteractive(page);
  const hint = page.locator(".explore__line");
  await expect(hint).toHaveText("Drag the Earth to look around.");
  const orbit = page.getByRole("button", { name: /Orbit here/ });
  await expect(orbit).toBeVisible();
  const hintBox = await hint.boundingBox();
  const orbitBox = await orbit.boundingBox();
  expect(hintBox).not.toBeNull();
  expect(orbitBox).not.toBeNull();
  const apart =
    hintBox!.x >= orbitBox!.x + orbitBox!.width + 6 ||
    hintBox!.x + hintBox!.width <= orbitBox!.x - 6 ||
    hintBox!.y >= orbitBox!.y + orbitBox!.height + 6 ||
    hintBox!.y + hintBox!.height <= orbitBox!.y - 6;
  expect(apart).toBe(true);
});

test("the welcome card leaves the Explore chips and Hide readable", async ({
  page,
}) => {
  await showWelcome(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await awaitAppInteractive(page, 30_000, { keepIntro: true });
  const explore = page.locator("#explore");
  await expect(explore).toBeVisible();
  await expect(page.locator("#intro")).toBeVisible();
  const chip = explore.locator(".explore__chip").first();
  await expect(chip).toBeVisible();
  const hide = explore.locator(".explore__hide");
  await expect(hide).toBeVisible();
  const caption = page.locator(".intro__caption");
  await expect(caption).toHaveText("Earth right now. Try a place.");
  const truncated = await caption.evaluate(
    (el) => el.scrollWidth > el.clientWidth + 1
  );
  expect(truncated).toBe(false);
  const chipBox = await chip.boundingBox();
  const hideBox = await hide.boundingBox();
  const introBox = await page.locator("#intro").boundingBox();
  const actionsBox = await page.locator("#actions").boundingBox();
  expect(chipBox).not.toBeNull();
  expect(hideBox).not.toBeNull();
  expect(introBox).not.toBeNull();
  expect(actionsBox).not.toBeNull();
  expect(chipBox!.width).toBeGreaterThan(80);
  expect(hideBox!.x).toBeGreaterThanOrEqual(chipBox!.x + chipBox!.width - 1);
  expect(exploreBoxBelow(introBox!, hideBox!)).toBe(true);
  const hideClearOfActions =
    hideBox!.x + hideBox!.width <= actionsBox!.x ||
    hideBox!.y >= actionsBox!.y + actionsBox!.height ||
    hideBox!.y + hideBox!.height <= actionsBox!.y;
  expect(hideClearOfActions).toBe(true);
});

function exploreBoxBelow(
  intro: { y: number; height: number },
  row: { y: number }
): boolean {
  return row.y >= intro.y + intro.height + 4;
}

test("the Explore label stays readable on a light laptop", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    localStorage.setItem("roamingeye:theme", "light");
  });
  await page.goto("/");
  await awaitAppInteractive(page);
  const label = page.locator(".explore__label");
  await expect(label).toBeVisible();
  await expect(label).toHaveText("Explore");
  const look = await label.evaluate((el) => {
    const style = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    return {
      color: style.color,
      background: style.backgroundColor,
      width: box.width,
      height: box.height,
    };
  });
  expect(look.width).toBeGreaterThan(40);
  expect(look.height).toBeGreaterThan(20);
  expect(look.background).not.toBe("rgba(0, 0, 0, 0)");
  expect(look.background).not.toBe("transparent");
});

test("phone Explore shows every chip name in full", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await expect(page.locator("#explore")).toBeVisible();
  await expect(page.locator("#explore-countries")).toBeVisible({
    timeout: 20_000,
  });
  await expect
    .poll(async () => page.locator(".explore__chip").count())
    .toBeGreaterThan(2);
  const layout = await page.evaluate(() => {
    const hide = document.querySelector(".explore__hide");
    const chips = [...document.querySelectorAll<HTMLElement>(".explore__chip")];
    if (!(hide instanceof HTMLElement))
      return { ok: false, reason: "missing-hide" };
    const hideBox = hide.getBoundingClientRect();
    const problems: string[] = [];
    for (const chip of chips) {
      const box = chip.getBoundingClientRect();
      const text = chip.textContent ?? "";
      if (chip.scrollWidth > chip.clientWidth + 1) {
        problems.push(`${text} is cut inside the chip`);
      }
      if (box.width < 8 || box.height < 8) {
        problems.push(`${text} is not on screen`);
      }
      const overlap = !(
        box.right <= hideBox.left + 1 ||
        box.left >= hideBox.right - 1 ||
        box.bottom <= hideBox.top + 1 ||
        box.top >= hideBox.bottom - 1
      );
      if (overlap) problems.push(`${text} sits on Hide`);
    }
    return {
      ok: problems.length === 0,
      problems,
      labels: chips.map((chip) => chip.textContent),
    };
  });
  expect(layout, JSON.stringify(layout)).toMatchObject({ ok: true });
});

test("the Explore label stays off the Satellite date on a desk", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#do=layer:today-earth");
  await awaitAppInteractive(page);
  await expect(page.locator("#explore")).toBeVisible();
  const date = page.locator("#today-earth-label");
  await expect(date).toBeVisible({ timeout: 30_000 });
  await expect(date).toContainText("Satellite");
  const dateBox = await date.boundingBox();
  const labelBox = await page.locator(".explore__label").boundingBox();
  expect(dateBox).not.toBeNull();
  expect(labelBox).not.toBeNull();
  const apart =
    labelBox!.x >= dateBox!.x + dateBox!.width ||
    labelBox!.x + labelBox!.width <= dateBox!.x ||
    labelBox!.y >= dateBox!.y + dateBox!.height ||
    labelBox!.y + labelBox!.height <= dateBox!.y;
  expect(apart).toBe(true);
});
