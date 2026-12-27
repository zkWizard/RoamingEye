import { test, expect } from "@playwright/test";
import { awaitAppInteractive } from "./boot";
import { openHistoryChart } from "./globe";

/**
 * The bottom dock and an open chart leave the globe and the colour ramp
 * usable at the laptop sizes people actually have.
 *
 * A short laptop used to pin the chart to the top of the window, which covered
 * the name, because that rule was written for a dock hundreds of pixels tall.
 * The dock is one short row now. The ramp sits on its right, so a chart on the
 * left does not meet it. These sizes lock both facts. The phone layout is the
 * last test: it opens folded, and this file must not move it.
 */

const LAPTOPS = [
  { name: "1280x720", width: 1280, height: 720 },
  { name: "1366x768", width: 1366, height: 768 },
  { name: "1440x900", width: 1440, height: 900 },
  { name: "1440x1200", width: 1440, height: 1200 },
  { name: "1920x1080", width: 1920, height: 1080 },
];

const LONG_DETAIL =
  "About 0.02 per value. The colours are a guide, so a small shift can change the reading. The months are spread across the year, and a cloudy month is left out.";

function rects(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
    const box = (sel: string) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return null;
      return {
        top: r.top,
        right: r.right,
        bottom: r.bottom,
        left: r.left,
      };
    };
    const mid = document.elementFromPoint(
      Math.round(window.innerWidth / 2),
      Math.round(window.innerHeight / 2)
    );
    return {
      mid: mid?.id ?? "",
      probe: box(".probe"),
      ramp: box(".legend__bar"),
      dock: box("#controls"),
      brand: box(".brand"),
      header: box(".overlay--top"),
      explore: box("#explore"),
      tilt: box(".tilt-dock"),
      height: window.innerHeight,
    };
  });
}

function overlap(
  a: { top: number; right: number; bottom: number; left: number },
  b: { top: number; right: number; bottom: number; left: number }
) {
  const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return x > 0 && y > 0;
}

for (const size of LAPTOPS) {
  test(`the dock and the chart fit at ${size.name}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto("/");
    await awaitAppInteractive(page);

    const closed = await rects(page);
    expect(closed.mid, "the dock covers the middle").toBe("globe");
    expect(closed.dock, "the dock is missing").not.toBeNull();
    expect(closed.dock!.top, "the dock reaches the middle").toBeGreaterThan(
      size.height / 2
    );
    expect(closed.ramp, "the colour ramp is missing").not.toBeNull();

    const aim = {
      x: Math.round(size.width * 0.55),
      y: Math.round(size.height * 0.34),
    };
    await expect
      .poll(() =>
        page.evaluate(
          (point) => document.elementFromPoint(point.x, point.y)?.id ?? "",
          aim
        )
      )
      .toBe("globe");
    await page.locator("#globe").click({ position: aim });
    await openHistoryChart(page);
    await expect(page.locator(".probe")).toHaveClass(/is-open/, {
      timeout: 20_000,
    });
    await page.evaluate((text) => {
      const detail = document.querySelector<HTMLElement>(
        ".probe__status-detail"
      );
      if (!detail) return;
      detail.hidden = false;
      detail.textContent = text;
      const measure = detail.closest("details");
      if (measure instanceof HTMLDetailsElement) {
        measure.hidden = false;
        measure.open = true;
      }
    }, LONG_DETAIL);

    const open = await rects(page);
    expect(open.mid, "the chart covers the middle").toBe("globe");
    expect(open.probe, "the chart did not open").not.toBeNull();
    expect(
      open.ramp,
      "the colour ramp hid when the chart opened"
    ).not.toBeNull();
    expect(
      overlap(open.probe!, open.ramp!),
      "the chart covers the colour ramp"
    ).toBe(false);
    expect(open.probe!.bottom, "the chart stands on the dock").toBeLessThan(
      open.dock!.top
    );
    expect(
      open.probe!.top,
      "the chart top is off screen"
    ).toBeGreaterThanOrEqual(0);
    expect(open.header, "the header is missing").not.toBeNull();
    expect(
      open.probe!.top,
      "the chart covers the header"
    ).toBeGreaterThanOrEqual(open.header!.bottom - 1);
    if (size.height <= 720) {
      expect(open.brand, "the wordmark is missing").not.toBeNull();
      expect(
        open.probe!.top,
        "the chart covers the name"
      ).toBeGreaterThanOrEqual(open.brand!.bottom - 1);
    }
    if (size.width >= 1200 && size.height <= 768) {
      if (open.explore) {
        expect(
          overlap(open.probe!, open.explore),
          "the chart covers the Explore row"
        ).toBe(false);
      }
      if (open.tilt) {
        expect(
          overlap(open.probe!, open.tilt),
          "the chart covers the camera buttons"
        ).toBe(false);
      }
    }
    const drawHit = await page.evaluate(() => {
      const draw = document.querySelector(".draw-button");
      if (!(draw instanceof HTMLElement)) return "";
      const box = draw.getBoundingClientRect();
      const hit = document.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2
      );
      return hit?.closest(".draw-button") ? "draw" : (hit?.id ?? "");
    });
    expect(drawHit, "the chart covers Draw region").toBe("draw");
  });
}

const PHONES = [
  { name: "390x844", width: 390, height: 844 },
  { name: "360x640", width: 360, height: 640 },
];

function overlapAmount(
  a: { top: number; right: number; bottom: number; left: number },
  b: { top: number; right: number; bottom: number; left: number }
) {
  const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return x > 1 && y > 1;
}

async function hitName(
  page: import("@playwright/test").Page,
  selector: string
) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!(el instanceof HTMLElement)) return "missing";
    const box = el.getBoundingClientRect();
    const hit = document.elementFromPoint(
      box.left + box.width / 2,
      box.top + box.height / 2
    );
    if (!hit) return "null";
    if (hit === el || el.contains(hit)) return "self";
    return `${hit.tagName}${hit.id ? "#" + hit.id : ""}`;
  }, selector);
}

for (const size of PHONES) {
  test(`the phone history chart stays clear at ${size.name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto("/");
    await awaitAppInteractive(page);
    await expect(page.locator("#app")).toHaveClass(/mobile-compact-ui/);

    const aim = {
      x: Math.round(size.width * 0.55),
      y: Math.round(size.height * 0.34),
    };
    await page.locator("#globe").click({ position: aim });
    await openHistoryChart(page);
    await expect(page.locator(".probe")).toHaveClass(/is-open/, {
      timeout: 20_000,
    });
    await expect
      .poll(async () => {
        const chart = await page.locator("#probe-panel").boundingBox();
        const plot = await page.locator(".probe__chart").boundingBox();
        const explore = await page.locator("#explore").boundingBox();
        const surprise = await page.locator(".surprise-me").boundingBox();
        if (!chart || !plot) return false;
        const floor = explore
          ? explore.y + explore.height
          : surprise
            ? surprise.y + surprise.height
            : 0;
        return (
          chart.y >= floor - 1 &&
          plot.y >= chart.y - 1 &&
          plot.y + plot.height <= chart.y + chart.height + 1
        );
      })
      .toBe(true);

    const open = await page.evaluate(() => {
      const box = (sel: string) => {
        const el = document.querySelector(sel);
        if (!(el instanceof HTMLElement) || el.hidden) return null;
        const style = getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden") {
          return null;
        }
        const r = el.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) return null;
        return {
          top: r.top,
          right: r.right,
          bottom: r.bottom,
          left: r.left,
        };
      };
      return {
        probe: box("#probe-panel"),
        search: box(".search"),
        surprise: box(".surprise-me"),
        explore: box("#explore"),
        tilt: box(".tilt-dock"),
        dock: box("#controls"),
        plot: box(".probe__chart"),
      };
    });
    expect(open.probe, "the chart did not open").not.toBeNull();
    expect(open.search, "the search bar is missing").not.toBeNull();
    expect(open.surprise, "Surprise me is missing").not.toBeNull();
    expect(open.dock, "the dock is missing").not.toBeNull();
    expect(open.plot, "the plot is missing").not.toBeNull();
    expect(
      overlapAmount(open.probe!, open.search!),
      "the chart covers the search bar"
    ).toBe(false);
    expect(
      overlapAmount(open.probe!, open.surprise!),
      "the chart covers Surprise me"
    ).toBe(false);
    if (open.explore) {
      expect(
        overlapAmount(open.probe!, open.explore),
        "the chart covers the Explore chips"
      ).toBe(false);
      expect(
        open.probe!.top,
        "the chart starts under Explore"
      ).toBeGreaterThanOrEqual(open.explore.bottom - 1);
    } else {
      expect(
        open.probe!.top,
        "the chart starts under Surprise me"
      ).toBeGreaterThanOrEqual(open.surprise!.bottom - 1);
    }
    if (open.tilt) {
      expect(
        overlapAmount(open.probe!, open.tilt),
        "the chart covers the camera buttons"
      ).toBe(false);
    }
    expect(
      open.probe!.bottom,
      "the chart stands on the dock"
    ).toBeLessThanOrEqual(open.dock!.top + 1);
    expect(
      open.plot!.top,
      "the plot starts above the chart"
    ).toBeGreaterThanOrEqual(open.probe!.top - 1);
    expect(
      open.plot!.bottom,
      "the plot is cut off inside the chart"
    ).toBeLessThanOrEqual(open.probe!.bottom + 1);
    expect(
      open.plot!.top,
      "the plot starts above the window"
    ).toBeGreaterThanOrEqual(0);
    expect(
      open.plot!.bottom,
      "the plot runs past the window"
    ).toBeLessThanOrEqual(size.height);
    expect(
      open.plot!.bottom - open.plot!.top,
      "the plot is too short"
    ).toBeGreaterThan(96);

    expect(await hitName(page, ".probe__title"), "the chart title").toBe(
      "self"
    );
    expect(await hitName(page, ".probe__close"), "Close").toBe("self");
    expect(await hitName(page, ".probe__segment-btn"), "This spot").toBe(
      "self"
    );
    expect(await hitName(page, ".probe__chart"), "the plot").toBe("self");

    await page.locator(".search__input").click();
    await expect(page.locator(".search__popup")).toBeVisible();
    await expect
      .poll(async () => {
        const chart = await page.locator("#probe-panel").boundingBox();
        const search = await page.locator(".search").boundingBox();
        const popup = await page.locator(".search__popup").boundingBox();
        const dock = await page.locator("#controls").boundingBox();
        if (!chart || !search || !popup || !dock) return false;
        const floor = Math.max(
          search.y + search.height,
          popup.y + popup.height
        );
        return chart.y >= floor - 1 && chart.y + chart.height <= dock.y + 1;
      })
      .toBe(true);
  });
}

const DRAW_SIZES = [
  { name: "1280x720", width: 1280, height: 720 },
  { name: "1366x768", width: 1366, height: 768 },
  { name: "1440x900", width: 1440, height: 900 },
  { name: "390x844", width: 390, height: 844 },
];

for (const size of DRAW_SIZES) {
  test(`Draw region hides the old chart at ${size.name}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto("/");
    await awaitAppInteractive(page);

    const aim = {
      x: Math.round(size.width * 0.55),
      y: Math.round(size.height * 0.34),
    };
    await page.locator("#globe").click({ position: aim });
    await openHistoryChart(page);
    await expect(page.locator(".probe")).toHaveClass(/is-open/, {
      timeout: 20_000,
    });

    const draw = page.locator(".draw-button");
    if (!(await draw.isVisible())) {
      await page.locator("#more-button").click();
    }
    await draw.click();
    await expect(page.locator(".draw-banner")).toBeVisible();
    await expect(page.locator("#probe-panel")).not.toHaveClass(/is-open/);
    await expect(page.locator("#probe-panel")).toBeHidden();
    await expect(page.locator(".probe__download").first()).toBeHidden();
    await expect(page.getByRole("button", { name: "Copy CSV" })).toBeHidden();

    const shown = await page.evaluate(() => {
      const card = document.querySelector(".draw-banner");
      const probe = document.querySelector("#probe-panel");
      if (!(card instanceof HTMLElement) || !(probe instanceof HTMLElement)) {
        return { card: false, probeVisible: true, csvAround: true };
      }
      const cardBox = card.getBoundingClientRect();
      const probeStyle = getComputedStyle(probe);
      const probeVisible =
        probeStyle.display !== "none" &&
        probeStyle.visibility !== "hidden" &&
        probe.getBoundingClientRect().height > 1;
      const points = [
        [cardBox.left + cardBox.width / 2, cardBox.bottom + 8],
        [cardBox.left + 12, cardBox.bottom + 8],
        [cardBox.right - 12, cardBox.top - 8],
      ];
      const csvAround = points.some(([x, y]) => {
        const hit = document.elementFromPoint(x, y);
        return Boolean(hit?.closest("#probe-panel"));
      });
      return { card: true, probeVisible, csvAround };
    });
    expect(shown.card, "the Draw card is missing").toBe(true);
    expect(shown.probeVisible, "the old chart is still showing").toBe(false);
    expect(shown.csvAround, "the old chart shows around the Draw card").toBe(
      false
    );
  });
}

test("a return visit on a phone opens with the colour scale", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await awaitAppInteractive(page);

  await expect(page.locator("#app")).toHaveClass(/mobile-compact-ui/);
  await expect(page.locator("#controls")).not.toHaveClass(/is-collapsed/);
  await expect(page.locator("#hud-collapse")).toBeVisible();
  await expect(page.locator("#hud-collapse")).toHaveAttribute(
    "aria-expanded",
    "true"
  );
  await expect(page.locator(".legend__bar")).toBeVisible();
  await expect(page.locator("#provenance")).toContainText(
    "NASA Terra satellite, monthly"
  );
  await expect(page.locator("#timeline")).toBeVisible();

  const open = await rects(page);
  expect(open.mid, "the open dock covers the middle").toBe("globe");
  expect(open.dock!.top).toBeGreaterThan(844 / 2);
  const orbit = await page.locator(".tilt-dock__orbit").boundingBox();
  expect(orbit!.y + orbit!.height).toBeLessThanOrEqual(open.dock!.top + 1);
});
