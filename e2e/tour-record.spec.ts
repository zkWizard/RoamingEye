import { test, expect } from "@playwright/test";
import { statSync } from "node:fs";
import { awaitAppInteractive } from "./boot";

/**
 * Record this tour (StoryCard + ClipRecorder): the cinematic flight, from
 * the first shot, saved as a video. The button is on the story card.
 * Cancel stops it and does not download.
 */

test("record this tour shows progress and cancel, and cancel does not save", async ({
  page,
}) => {
  await page.goto("/#story=canada-smoke-2023");
  await awaitAppInteractive(page);
  const record = page.locator(".stories__record");
  await expect(record).toHaveText("Record this tour");

  let downloaded = false;
  page.on("download", () => {
    downloaded = true;
  });
  await record.click();
  await expect(page.locator(".stories__status")).toContainText(/Recording/);
  await expect(page.locator(".stories__recording .stories__button")).toHaveText(
    "Cancel"
  );
  await expect(page.locator(".stories__meter")).toHaveAttribute(
    "aria-valuenow",
    /[1-9]/
  );
  await expect(page.locator("#timeline")).toHaveClass(/is-recording/);

  await page.locator(".stories__recording .stories__button").click();
  await expect(record).toHaveText("Record this tour");
  await expect(page.locator(".stories__recording")).toBeHidden();
  await expect(page.locator("#timeline")).not.toHaveClass(/is-recording/);
  await page.waitForTimeout(600);
  expect(downloaded).toBe(false);
});

test("record this tour saves a video of the whole flight", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/#story=canada-smoke-2023");
  await awaitAppInteractive(page);

  const download = page.waitForEvent("download", { timeout: 60_000 });
  await page.locator(".stories__record").click();
  await expect(page.locator(".stories__status")).toContainText(/shot \d of/, {
    timeout: 15_000,
  });

  const file = await download;
  expect(file.suggestedFilename()).toMatch(
    /^roamingeye_canada-smoke-2023_2023-\d\d_2023-\d\d_v[\d.]+\.(mp4|webm)$/
  );
  const saved = await file.path();
  expect(statSync(saved).size).toBeGreaterThan(20_000);
  await expect(page.locator(".stories__record")).toHaveText("Record this tour");
  await expect(page.locator(".stories__recording")).toBeHidden();
});
