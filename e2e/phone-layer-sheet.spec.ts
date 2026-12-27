import { test, expect } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * On a phone the layer list was a card about 86vw wide. A strip of globe
 * stayed visible beside it, with the tilt buttons in that strip. The list
 * is a sheet the width of the screen, sitting on the dock.
 */

const PHONES = [
  { name: "390x844", width: 390, height: 844 },
  { name: "360x780", width: 360, height: 780 },
];

for (const phone of PHONES) {
  test(`the layer list is a full-width sheet at ${phone.name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: phone.width, height: phone.height });
    await page.goto("/");
    await awaitAppInteractive(page);
    await page.locator(".layer-selector__trigger").click();
    const panel = page.locator(".layer-selector__panel.is-open");
    await expect(panel).toBeVisible();

    const box = await page.evaluate(() => {
      const el = document.querySelector(".layer-selector__panel");
      const dock = document.querySelector(".overlay--bottom");
      if (!el || !dock) return null;
      const r = el.getBoundingClientRect();
      const d = dock.getBoundingClientRect();
      return {
        left: r.left,
        rightGap: window.innerWidth - r.right,
        gapAboveDock: d.top - r.bottom,
        height: r.height,
      };
    });
    expect(box).not.toBeNull();
    expect(box!.left).toBeLessThanOrEqual(1);
    expect(box!.rightGap).toBeLessThanOrEqual(1);
    expect(Math.abs(box!.gapAboveDock)).toBeLessThanOrEqual(2);
    expect(box!.height).toBeGreaterThan(160);
    expect(box!.height).toBeLessThan(phone.height * 0.55);
  });
}

test("the phone layer list starts clear of the search bar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await page.locator(".layer-selector__trigger").click();
  const panel = page.locator(".layer-selector__panel.is-open");
  await expect(panel).toBeVisible();

  const place = await page.evaluate(() => {
    const sheet = document.querySelector(".layer-selector__panel");
    const search = document.querySelector(".search");
    if (!sheet || !search) return null;
    const sheetBox = sheet.getBoundingClientRect();
    const searchBox = search.getBoundingClientRect();
    const titles = [
      ...sheet.querySelectorAll(".layer-selector__group-title"),
    ].map((el) => (el.textContent ?? "").replace(/\s+/g, " ").trim());
    const about = [
      ...sheet.querySelectorAll<HTMLAnchorElement>(".layer-selector__about"),
    ].map((el) => ({
      text: (el.textContent ?? "").replace(/\s+/g, " ").trim(),
      label: el.getAttribute("aria-label"),
    }));
    return {
      gap: sheetBox.top - searchBox.bottom,
      titles,
      about,
    };
  });
  expect(place).not.toBeNull();
  expect(place!.gap).toBeGreaterThanOrEqual(40);
  expect(place!.titles).toEqual([]);
  await expect(page.locator(".layer-selector__close")).toBeVisible();
  await expect(page.locator(".layer-selector__more > summary")).toHaveText(
    "More"
  );
  const optionNames = await page
    .locator(".layer-selector__option-name")
    .allTextContents();
  expect(optionNames.map((name) => name.trim()).slice(0, 8)).toEqual([
    "Greenery",
    "Rain & snow",
    "Surface water",
    "Night lights",
    "Smoke & dust",
    "Snow cover",
    "Ocean temperature",
    "Land temperature",
  ]);
  expect(optionNames.map((name) => name.trim())).toContain("Surface water");
  expect(place!.about.map((item) => item.text)).toEqual(
    Array(place!.about.length).fill("")
  );
  expect(place!.about.map((item) => item.label)).toContain("About Greenery");
  expect(place!.about).toHaveLength(14);
});

test("lower layer rows scroll clear of the timeline", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await page.locator(".layer-selector__trigger").click();
  await page.locator(".layer-selector__more > summary").click();
  const panel = page.locator(".layer-selector__panel.is-open");
  await expect(panel).toBeVisible();

  const crossed = await page.evaluate(() => {
    const sheet = document.querySelector(".layer-selector__panel");
    const dock = document.querySelector(".overlay--bottom");
    if (!sheet || !dock) return ["missing sheet"];
    const box = sheet.getBoundingClientRect();
    const dockTop = dock.getBoundingClientRect().top;
    const problems: string[] = [];
    if (box.bottom > dockTop + 2) {
      problems.push(
        `panel bottom ${Math.round(box.bottom)} is under the dock ${Math.round(dockTop)}`
      );
    }
    const above = document.elementFromPoint(box.left + 24, dockTop - 4);
    if (!above || !sheet.contains(above)) {
      problems.push(`just above the dock -> ${above?.className || "none"}`);
    }
    return problems;
  });
  expect(crossed).toEqual([]);

  await panel.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  const reached = await page.evaluate(() => {
    const sheet = document.querySelector(".layer-selector__panel");
    const dock = document.querySelector(".overlay--bottom");
    if (!sheet || !dock) return ["missing sheet"];
    const dockTop = dock.getBoundingClientRect().top;
    const last = [
      ...sheet.querySelectorAll<HTMLElement>(".layer-selector__option"),
    ].at(-1);
    if (!last) return ["missing last option"];
    const rect = last.getBoundingClientRect();
    const y = Math.min(Math.max(rect.top + 12, rect.top), dockTop - 4);
    const hit = document.elementFromPoint(rect.left + 24, y);
    const problems: string[] = [];
    if (rect.top >= dockTop) {
      problems.push(
        `last row starts under the dock at ${Math.round(rect.top)}`
      );
    }
    if (!hit || !last.contains(hit)) {
      problems.push(`last row -> ${hit?.className || "none"}`);
    }
    return problems;
  });
  expect(reached).toEqual([]);
});
