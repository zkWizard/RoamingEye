import { expect, test, type Page } from "@playwright/test";
import { chooseFromMoreMenu } from "./actions";
import { awaitAppInteractive } from "./boot";

declare global {
  interface Window {
    __RENDER_ACTIVE__?: boolean;
  }
}

/**
 * A Then vs Now story parks chips and a caption on the left. Those cards
 * used to cover the Explore chips and the This view title. Land cover also
 * printed every year on the dock, so 2001 through 2024 ran together.
 *
 * Reduced motion lands the story camera in one step. A phone close-up can
 * stall a software WebGL page, so the phone check reads the caption and
 * the year labels as soon as the story is open. Desktop freezes the globe
 * and reads the boxes. This view stays hidden while the chips are open.
 */

const DESK_SIZES = [
  { name: "1440x900", width: 1440, height: 900 },
  { name: "1280x800", width: 1280, height: 800 },
] as const;

type Box = {
  top: number;
  left: number;
  right: number;
  bottom: number;
};

function overlaps(a: Box | null, b: Box | null): boolean {
  if (!a || !b) return false;
  return !(
    a.right <= b.left ||
    b.right <= a.left ||
    a.bottom <= b.top ||
    b.bottom <= a.top
  );
}

async function pauseGlobe(page: Page): Promise<void> {
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForFunction(() => window.__RENDER_ACTIVE__ === false, null, {
    timeout: 5_000,
  });
}

async function openLakeMead(page: Page): Promise<void> {
  await page.goto("/");
  await awaitAppInteractive(page);
  const thenNow = page.locator("#then-now-button");
  if (!(await thenNow.isVisible().catch(() => false))) {
    await chooseFromMoreMenu(page, "#then-now-button");
  } else {
    await thenNow.click();
  }
  await page.locator("[data-preset-id='lake-mead']").click();
  await expect(page.locator(".then-now-banner")).toBeVisible();
  await expect(page.locator(".timeline__readout")).toHaveText("2024");
}

async function storyBoxes(page: Page): Promise<{
  banner: Box | null;
  picker: Box | null;
  explore: Box | null;
  near: Box | null;
  place: Box | null;
  toolbar: Box | null;
  camera: Box | null;
  dock: Box | null;
  thenChip: Box | null;
  nowChip: Box | null;
  nearPlace: string | null;
}> {
  return page.evaluate(() => {
    const boxOf = (selector: string): Box | null => {
      const el = document.querySelector(selector);
      if (!el || (el instanceof HTMLElement && el.hidden)) return null;
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") {
        return null;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return null;
      return {
        top: rect.top,
        left: rect.left,
        right: rect.right,
        bottom: rect.bottom,
      };
    };
    return {
      banner: boxOf(".then-now-banner"),
      picker: boxOf(".then-now-picker"),
      explore: boxOf("#explore .explore__row"),
      near: boxOf(".near-here"),
      place: boxOf(".searched-place:not([hidden])"),
      toolbar: boxOf("#actions"),
      camera: boxOf(".tilt-dock"),
      dock: boxOf("#controls"),
      thenChip: boxOf(".compare-divider__chip--pinned"),
      nowChip: boxOf(".compare-divider__chip--live"),
      nearPlace:
        document.querySelector(".near-here__place")?.textContent ?? null,
    };
  });
}

function storyClear(boxes: Awaited<ReturnType<typeof storyBoxes>>): boolean {
  if (boxes.banner === null || boxes.picker === null) return false;
  const chrome = [
    boxes.explore,
    boxes.near,
    boxes.place,
    boxes.toolbar,
    boxes.camera,
    boxes.dock,
    boxes.thenChip,
    boxes.nowChip,
  ];
  if (chrome.some((box) => overlaps(boxes.banner, box))) return false;
  if (chrome.some((box) => overlaps(boxes.picker, box))) return false;
  return !overlaps(boxes.banner, boxes.picker);
}

async function yearLabelGap(page: Page): Promise<{
  labels: string[];
  minGap: number | null;
  ticks: number;
}> {
  return page.evaluate(() => {
    const labels = [
      ...document.querySelectorAll<HTMLElement>(".timeline__year"),
    ]
      .map((el) => {
        const rect = el.getBoundingClientRect();
        return {
          text: el.textContent ?? "",
          left: rect.left,
          right: rect.right,
        };
      })
      .sort((a, b) => a.left - b.left);
    let minGap = Infinity;
    for (let i = 1; i < labels.length; i += 1) {
      minGap = Math.min(minGap, labels[i]!.left - labels[i - 1]!.right);
    }
    return {
      labels: labels.map((label) => label.text),
      minGap: minGap === Infinity ? null : minGap,
      ticks: document.querySelectorAll(".timeline__tick--year").length,
    };
  });
}

function expectYearLabelsClear(gap: {
  labels: string[];
  minGap: number | null;
  ticks: number;
}): void {
  expect(gap.ticks).toBeGreaterThanOrEqual(20);
  expect(gap.labels[0]).toBe("2001");
  expect(gap.labels.at(-1)).toBe("2024");
  expect(gap.labels.length).toBeLessThan(gap.ticks);
  expect(gap.minGap).toBeGreaterThan(0);
}

test.describe("desktop story layout", () => {
  test.use({ reducedMotion: "reduce" });

  for (const size of DESK_SIZES) {
    test(`Lake Mead story caption stays clear at ${size.name}`, async ({
      page,
    }) => {
      test.setTimeout(60_000);
      await page.setViewportSize({ width: size.width, height: size.height });
      await openLakeMead(page);
      await pauseGlobe(page);

      await expect
        .poll(
          async () => {
            const boxes = await storyBoxes(page);
            if (boxes.near === null && storyClear(boxes)) {
              return "clear";
            }
            return JSON.stringify(boxes);
          },
          { timeout: 10_000 }
        )
        .toBe("clear");
    });
  }

  test("Land cover year labels stay apart and keep every tick", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await openLakeMead(page);
    await expect
      .poll(async () => (await yearLabelGap(page)).minGap ?? 0, {
        timeout: 8_000,
      })
      .toBeGreaterThan(0);
    expectYearLabelsClear(await yearLabelGap(page));
  });
});

test("Lake Mead story caption stays clear at 390x844", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await openLakeMead(page);
  await expect
    .poll(
      async () => {
        const boxes = await storyBoxes(page);
        if (boxes.explore !== null && storyClear(boxes)) {
          return "clear";
        }
        return JSON.stringify(boxes);
      },
      { timeout: 8_000 }
    )
    .toBe("clear");
  await expect
    .poll(async () => (await yearLabelGap(page)).minGap ?? 0, {
      timeout: 8_000,
    })
    .toBeGreaterThan(0);
  expectYearLabelsClear(await yearLabelGap(page));
  await expect(page.locator(".then-now-picker__swipe")).toBeVisible();
  await expect(page.locator(".then-now-picker__swipe")).toHaveText(
    "Swipe sideways for more places"
  );
});
