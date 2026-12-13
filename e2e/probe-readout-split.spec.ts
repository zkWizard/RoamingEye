import { test, expect } from "@playwright/test";
import { awaitAppInteractive } from "./boot";
import { fulfillImageryLocally } from "./gibs-fixture";

/**
 * The settled probe readout speaks one plain summary.
 *
 * `.probe__status` is `aria-live="polite"`. The line under the chart names the
 * span and the low, average, and high in everyday words. The precise min, mean,
 * and max, and everything from the per-value uncertainty onward, sit in a
 * closed "How this is measured" disclosure. That disclosure is not a live
 * region, so a clause that lands a moment later is not announced.
 *
 * This spec pins both ends: the spoken line carries the summary and must not
 * carry the uncertainty clause, and opening the disclosure shows that clause.
 *
 * The camera is aimed rather than left at the boot default, which sits at
 * 0°N 90°W, open Pacific, where NDVI returns no usable month and takes the
 * domain-note path instead: one standalone sentence with no trailing half and
 * nothing to split. The Amazon basin returns a full 316-of-316 record, so the
 * split is actually exercised. Enter probes the camera's subpoint (see the
 * canvas keydown handler in main.ts), so the hash aims the probe.
 *
 * Reaching a settled readout samples the layer's whole record. Live GIBS,
 * competing with the terrain mesh for sockets, took about a minute locally
 * and blew the 90s and 180s CI budgets. The imagery is served from a
 * legend-green fixture instead (e2e/gibs-fixture.ts): the split only exists
 * on a finished record, and the record no longer depends on NASA being fast.
 * The sampler still walks every month. A GitHub runner finishes that walk in
 * a little over a minute (about five samples a second); the poll allows two
 * minutes and the test three, which is the ceiling rather than the runtime.
 * The Amazon aim stays, so removing the fixture falls through to open-ocean
 * no-data and fails here rather than passing on an empty line.
 *
 * Taller than the 1280x720 default for the reason probe-progress-announce and
 * probe-keyboard are: at 720 the bottom HUD covers the middle of the view,
 * which is the aim Enter charts.
 */

test.use({ viewport: { width: 1280, height: 900 } });
test.setTimeout(180_000);

/** Dense evergreen canopy: a full record on every sampled month. */
const AMAZON = "/#layer=ndvi&lat=-3.00&lon=-60.00&alt=1.80";

test("the reading is announced alone; its qualifications are not a live region", async ({
  page,
}) => {
  await fulfillImageryLocally(page);
  await page.goto(AMAZON);
  await awaitAppInteractive(page);

  const status = page.locator(".probe__status");
  const detail = page.locator(".probe__status-detail");

  // The detail paragraph is in the tree from boot. A region has to exist
  // before the mutation it carries, but holds nothing yet, and while empty it
  // is `hidden`. That is what keeps every non-stats message (the opening
  // "Sampling…", a chunk-load failure, an empty record's domain note) rendering
  // at exactly the height it always did.
  await expect(detail).toBeHidden();

  await page.locator("#globe").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".probe.is-open")).toHaveCount(1);

  // Settled = the status stopped being the opening message or the per-month
  // counter that replaces it.
  await expect
    .poll(
      async () => {
        const text = ((await status.textContent()) ?? "").trim();
        return text === "" || /^Checking past years/.test(text)
          ? "pending"
          : "settled";
      },
      { message: "the probe never settled", timeout: 120_000 }
    )
    .toBe("settled");

  const settled = ((await status.textContent()) ?? "").trim();

  // The live region holds one plain summary: the span, then low, average, high.
  expect(settled, `status was: ${settled}`).toMatch(/\d+ months \(/);
  expect(settled).toMatch(/\bLow\b/);
  expect(settled).toMatch(/\baverage\b/);
  expect(settled).toMatch(/\bhigh\b/);

  // The uncertainty clause stays in the disclosure, not in the announcement.
  expect(
    settled,
    "the uncertainty clause opens the scientific notes and must not be announced with the summary"
  ).not.toMatch(/per value/);

  const measure = page.locator(".probe__measure");
  await expect(measure).toBeVisible();
  await expect(measure).not.toHaveAttribute("open", "");
  await expect(detail).toBeHidden();
  await measure.locator("summary").click();
  await expect(detail).toBeVisible();
  await expect(detail).toContainText("per value");
  await expect(page.locator(".probe__measure-reading")).toContainText("min");

  // Not a live region: a clause landing a moment after the result must not
  // re-interrupt a reader. Same argument the progress counter's `off` makes.
  expect(
    await detail.getAttribute("aria-live"),
    "the trailing half must not announce"
  ).toBeNull();

  // The announced half is the short, scannable one it reads as. 400 sits well
  // above the measured 166 and well below the 684 a re-merge would restore, so
  // this fails on a regression rather than on a layer whose clauses print wide.
  expect(
    settled.length,
    `the announced reading is ${settled.length} chars: ${settled}`
  ).toBeLessThan(400);
});
