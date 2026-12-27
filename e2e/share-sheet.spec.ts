import { test, expect, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * Share view opens a Share this view sheet with a postcard preview,
 * Copy link, Save postcard, and Share on X. The sheet stays between the
 * top chrome and the dock on a laptop and a phone.
 */

async function openShareSheet(page: Page): Promise<void> {
  await page.locator(".share-button").click();
  await expect(page.locator(".share-sheet.is-open")).toBeVisible();
  await expect(page.locator("#share-sheet-heading")).toHaveText(
    "Share this view"
  );
}

async function expectActionsInsidePanel(page: Page): Promise<void> {
  const clipped = await page.evaluate(() => {
    const panel = document.querySelector(".share-sheet__panel");
    if (!(panel instanceof HTMLElement)) return ["missing panel"];
    const box = panel.getBoundingClientRect();
    const missed: string[] = [];
    for (const selector of [
      ".share-sheet__copy",
      ".share-sheet__save",
      ".share-sheet__x",
      ".share-sheet__native",
    ]) {
      const node = document.querySelector(selector);
      if (!(node instanceof HTMLElement)) {
        if (selector !== ".share-sheet__native") missed.push(selector);
        continue;
      }
      const rect = node.getBoundingClientRect();
      if (rect.height < 1) continue;
      if (rect.top < box.top - 1 || rect.bottom > box.bottom + 1) {
        missed.push(selector);
      }
    }
    return missed;
  });
  expect(clipped).toEqual([]);
}

async function sheetBox(page: Page): Promise<{
  top: number;
  bottom: number;
  left: number;
  right: number;
  chromeBottom: number;
  dockTop: number;
  creditsTop: number;
}> {
  return page.evaluate(() => {
    const sheet = document.querySelector(".share-sheet__panel");
    const topBar = document.querySelector(".overlay--top");
    const dock = document.querySelector("#controls");
    const credits = document.querySelector(".attribution");
    if (!(sheet instanceof HTMLElement)) throw new Error("missing share sheet");
    const box = sheet.getBoundingClientRect();
    return {
      top: box.top,
      bottom: box.bottom,
      left: box.left,
      right: box.right,
      chromeBottom:
        topBar instanceof HTMLElement
          ? topBar.getBoundingClientRect().bottom
          : 0,
      dockTop:
        dock instanceof HTMLElement
          ? dock.getBoundingClientRect().top
          : window.innerHeight,
      creditsTop:
        credits instanceof HTMLElement
          ? credits.getBoundingClientRect().top
          : window.innerHeight,
    };
  });
}

test("a laptop Share this view sheet stays clear of the chrome", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await openShareSheet(page);
  await expect(page.locator(".share-sheet__copy")).toHaveText("Copy link");
  await expect(page.locator(".share-sheet__save")).toBeVisible();
  await expect(page.locator(".share-sheet__save")).toHaveText("Save postcard");
  await expect(page.locator(".share-sheet__x")).toBeVisible();
  await expect(page.locator(".share-sheet__x")).toHaveText("Share on X");
  await expect(page.locator(".share-sheet__place")).toHaveText("Earth");
  await expect(page.locator(".share-sheet__url")).toBeHidden();
  await expect(page.locator(".share-sheet__url-short")).toHaveCount(0);
  await expectActionsInsidePanel(page);
  const box = await sheetBox(page);
  expect(box.top).toBeGreaterThanOrEqual(box.chromeBottom - 1);
  expect(box.bottom).toBeLessThanOrEqual(box.dockTop + 1);
  expect(box.bottom).toBeLessThanOrEqual(box.creditsTop + 1);
  expect(box.left).toBeGreaterThanOrEqual(0);
  expect(box.right).toBeLessThanOrEqual(1280);
  await page.keyboard.press("Escape");
  await expect(page.locator(".share-sheet.is-open")).toHaveCount(0);
});

test("a tall laptop Share this view sheet keeps every action on screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await openShareSheet(page);
  await expect(page.locator(".share-sheet__copy")).toBeVisible();
  await expect(page.locator(".share-sheet__save")).toBeVisible();
  await expect(page.locator(".share-sheet__x")).toBeVisible();
  await expect(page.locator(".share-sheet__place")).toHaveText("Earth");
  await expect(page.locator(".share-sheet__url")).toBeHidden();
  await expectActionsInsidePanel(page);
  const box = await sheetBox(page);
  expect(box.top).toBeGreaterThanOrEqual(box.chromeBottom - 1);
  expect(box.bottom).toBeLessThanOrEqual(box.dockTop + 1);
  expect(box.left).toBeGreaterThanOrEqual(0);
  expect(box.right).toBeLessThanOrEqual(1440);
});

test("a phone Share this view sheet stays clear of the chrome", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await openShareSheet(page);
  await expect(page.locator(".share-sheet__copy")).toBeVisible();
  await expect(page.locator(".share-sheet__save")).toBeVisible();
  await expect(page.locator(".share-sheet__x")).toBeVisible();
  await expect(page.locator(".share-sheet__place")).toHaveText("Earth");
  await expect(page.locator(".share-sheet__url")).toBeHidden();
  await expectActionsInsidePanel(page);
  const box = await sheetBox(page);
  expect(box.top).toBeGreaterThanOrEqual(box.chromeBottom - 1);
  expect(box.bottom).toBeLessThanOrEqual(box.dockTop + 1);
  expect(box.left).toBeGreaterThanOrEqual(0);
  expect(box.right).toBeLessThanOrEqual(390);
  await page.locator(".share-sheet__close").click();
  await expect(page.locator(".share-sheet.is-open")).toHaveCount(0);
});
