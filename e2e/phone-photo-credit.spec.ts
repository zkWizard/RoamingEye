import { test, expect, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * On a phone, Satellite photo used to put the info icon on the last word
 * of "Esri, Maxar, and others". The icon keeps a spot on the top row and
 * the credit uses the line under it. The footer credit is a different line.
 */

const CREDIT = "Esri, Maxar, and others";

const PHONES = [
  { name: "360", width: 360, height: 844 },
  { name: "390", width: 390, height: 844 },
  { name: "430", width: 430, height: 844 },
];

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

interface Reading {
  credit: string;
  fontSize: number;
  words: Box | null;
  icon: Box | null;
  footerWords: Box | null;
  footerIcon: Box | null;
  footer: string;
}

function overlaps(a: Box | null, b: Box | null): boolean {
  if (!a || !b || a.width <= 0 || b.width <= 0) return false;
  return (
    a.left < b.right - 1 &&
    a.right > b.left + 1 &&
    a.top < b.bottom - 1 &&
    a.bottom > b.top + 1
  );
}

async function useTheme(page: Page, theme: "dark" | "light"): Promise<void> {
  await page.addInitScript((mode) => {
    localStorage.setItem("roamingeye:theme", mode);
  }, theme);
}

async function showSatelliteCredit(page: Page): Promise<void> {
  await page.evaluate((credit) => {
    document.querySelector("#legend")?.classList.add("is-satellite");
    document.querySelector("#controls")?.classList.remove("is-collapsed");
    const line = document.querySelector("#provenance");
    if (line) line.textContent = credit;
  }, CREDIT);
}

async function readDock(page: Page): Promise<Reading> {
  return page.evaluate(() => {
    const box = (el: Element | null): Box | null => {
      if (!(el instanceof HTMLElement)) return null;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return null;
      return {
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      };
    };
    const wordsOf = (el: Element | null): Box | null => {
      if (!(el instanceof HTMLElement)) return null;
      const range = document.createRange();
      range.selectNodeContents(el);
      return box(el) && range.getBoundingClientRect().width > 0
        ? boxFrom(range.getBoundingClientRect())
        : null;
    };
    const boxFrom = (r: DOMRect): Box => ({
      left: r.left,
      right: r.right,
      top: r.top,
      bottom: r.bottom,
      width: r.width,
      height: r.height,
    });
    const credit = document.querySelector("#provenance");
    const footer = document.querySelector(".attribution__brief");
    return {
      credit: (credit?.textContent ?? "").replace(/\s+/g, " ").trim(),
      fontSize: credit ? parseFloat(getComputedStyle(credit).fontSize) : 0,
      words: wordsOf(credit),
      icon: box(document.querySelector("#hud-info")),
      footerWords: wordsOf(footer),
      footerIcon: box(document.querySelector("#attribution-info")),
      footer: (footer?.textContent ?? "").replace(/\s+/g, " ").trim(),
    };
  });
}

for (const phone of PHONES) {
  for (const theme of ["dark", "light"] as const) {
    test(`the photo credit stays clear of the info icon at ${phone.name}px in ${theme}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: phone.width, height: phone.height });
      await useTheme(page, theme);
      await page.goto("/");
      await awaitAppInteractive(page);
      await showSatelliteCredit(page);
      const reading = await readDock(page);

      expect(reading.credit).toBe(CREDIT);
      expect(reading.credit).not.toContain("\u2014");
      expect(reading.fontSize).toBeGreaterThanOrEqual(12);
      expect(reading.words).not.toBeNull();
      expect(reading.icon).not.toBeNull();
      expect(reading.words!.width).toBeGreaterThan(100);
      expect(reading.icon!.width).toBeGreaterThanOrEqual(24);
      expect(overlaps(reading.words, reading.icon)).toBe(false);
      expect(reading.footer).toContain("fires from public services");
      expect(overlaps(reading.footerWords, reading.footerIcon)).toBe(false);
    });
  }
}

test("the desktop photo credit stays beside the info control", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await useTheme(page, "dark");
  await page.goto("/");
  await awaitAppInteractive(page);
  await showSatelliteCredit(page);
  const reading = await readDock(page);

  expect(reading.credit).toBe(CREDIT);
  expect(reading.fontSize).toBeGreaterThanOrEqual(12);
  expect(reading.words).not.toBeNull();
  expect(reading.icon).not.toBeNull();
  expect(reading.words!.width).toBeGreaterThan(100);
  expect(overlaps(reading.words, reading.icon)).toBe(false);
});
