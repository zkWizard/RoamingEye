import { expect, test } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * Wind and radar share the Wind now card. With the clock three days ahead,
 * the shipped wind file and the live radar are both past their cadence, and
 * both ages round to "3 days ago". The card must not print that sentence twice.
 */

test.use({ viewport: { width: 390, height: 844 } });

function delayVerdict(texts: string[]): "ok" | "duplicate" | "waiting" {
  if (texts.length === 0) return "waiting";
  if (
    texts.length === 1 &&
    /^Wind and radar delayed, last updated /.test(texts[0] ?? "")
  ) {
    return "ok";
  }
  const namedWind = texts.some((text) =>
    text.startsWith("Wind delayed, last updated ")
  );
  const namedRadar = texts.some((text) =>
    text.startsWith("Radar delayed, last updated ")
  );
  if (namedWind && namedRadar && new Set(texts).size === texts.length) {
    return "ok";
  }
  const generic = texts.filter((text) =>
    text.startsWith("Data delayed, last updated ")
  );
  if (generic.length >= 2) return "duplicate";
  return "waiting";
}

test("a phone names wind and radar when both feeds are three days late", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const fixed = Date.now() + 3 * 24 * 60 * 60 * 1000;
  await page.addInitScript((fixedMs: number) => {
    Date.now = () => fixedMs;
  }, fixed);

  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  await page.goto("/#do=layer:wind");
  await awaitAppInteractive(page);

  const card = page.locator(".weather-card");
  await expect(card).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".radar-chip")).toBeVisible({ timeout: 30_000 });

  await expect
    .poll(
      async () => {
        const texts = (
          await card.locator(".data-delay__pill").allTextContents()
        )
          .map((text) => text.trim())
          .filter(Boolean);
        return delayVerdict(texts);
      },
      { timeout: 30_000 }
    )
    .toBe("ok");

  expect(pageErrors).toEqual([]);
});
