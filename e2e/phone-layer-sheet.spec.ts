import { test, expect } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * On a phone the layer list was a card about 86vw wide. A strip of globe
 * stayed visible beside it, with the tilt buttons in that strip. The list
 * is a sheet the width of the screen, sitting on the dock.
 */

const PHONES = [
  { name: "390x844", width: 390, height: 844 },
  { name: "360x640", width: 360, height: 640 },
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
      const search = document.querySelector(".search");
      if (!el || !dock || !search) return null;
      const r = el.getBoundingClientRect();
      const d = dock.getBoundingClientRect();
      const s = search.getBoundingClientRect();
      return {
        left: r.left,
        rightGap: window.innerWidth - r.right,
        gapAboveDock: d.top - r.bottom,
        gapBelowSearch: r.top - s.bottom,
        height: r.height,
      };
    });
    expect(box).not.toBeNull();
    expect(box!.left).toBeLessThanOrEqual(1);
    expect(box!.rightGap).toBeLessThanOrEqual(1);
    expect(Math.abs(box!.gapAboveDock)).toBeLessThanOrEqual(2);
    expect(box!.gapBelowSearch).toBeGreaterThanOrEqual(40);
    expect(box!.height).toBeGreaterThan(160);
    expect(box!.height).toBeLessThan(phone.height - 160);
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
    const discover = document.querySelector("#discover-open");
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
    const searchHit = document.elementFromPoint(
      searchBox.left + searchBox.width / 2,
      searchBox.top + searchBox.height / 2
    );
    const discoverBox = discover?.getBoundingClientRect();
    const discoverHit = discoverBox
      ? document.elementFromPoint(
          discoverBox.left + discoverBox.width / 2,
          discoverBox.top + discoverBox.height / 2
        )
      : null;
    return {
      gap: sheetBox.top - searchBox.bottom,
      titles,
      about,
      searchClear: !!searchHit && search.contains(searchHit),
      discoverClear:
        !!discover && !!discoverHit && discover.contains(discoverHit),
    };
  });
  expect(place).not.toBeNull();
  expect(place!.gap).toBeGreaterThanOrEqual(40);
  expect(place!.searchClear).toBe(true);
  expect(place!.discoverClear).toBe(true);
  expect(place!.titles).toEqual([]);
  await expect(page.locator(".layer-selector__close")).toBeVisible();
  await expect(page.locator(".layer-selector__more > summary")).toHaveText(
    "More"
  );
  const optionNames = await page
    .locator(".layer-selector__option-name")
    .allTextContents();
  expect(optionNames.map((name) => name.trim()).slice(0, 8)).toEqual([
    "Satellite photo",
    "Greenery",
    "Rain & snow",
    "Night lights",
    "Surface water",
    "Smoke & dust",
    "Snow cover",
    "Ocean temperature",
  ]);
  expect(optionNames.map((name) => name.trim())).toContain("Surface water");
  expect(place!.about.map((item) => item.text)).toEqual(
    Array(place!.about.length).fill("")
  );
  expect(place!.about.map((item) => item.label)).toContain("About Greenery");
  expect(place!.about).toHaveLength(14);
});

for (const phone of [
  { name: "390x844", width: 390, height: 844 },
  { name: "360x640", width: 360, height: 640 },
]) {
  test(`more phone views are fully on screen at ${phone.name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: phone.width, height: phone.height });
    await page.goto("/");
    await awaitAppInteractive(page);
    await page.locator(".layer-selector__trigger").click();
    const panel = page.locator(".layer-selector__panel.is-open");
    await expect(panel).toBeVisible();

    const seen = await page.evaluate(() => {
      const sheet = document.querySelector(".layer-selector__panel");
      const list = document.querySelector(".layer-selector__scroll");
      const dock = document.querySelector(".overlay--bottom");
      if (!sheet || !list || !dock) return null;
      const listBox = list.getBoundingClientRect();
      const dockTop = dock.getBoundingClientRect().top;
      const names = [
        ...sheet.querySelectorAll<HTMLElement>(".layer-selector__option"),
      ]
        .filter((el) => el.closest("details:not([open])") === null)
        .map((el) => {
          const r = el.getBoundingClientRect();
          const name =
            el.querySelector(".layer-selector__option-name")?.textContent ?? "";
          return {
            name: name.trim(),
            fully:
              r.top >= listBox.top - 0.5 &&
              r.bottom <= listBox.bottom + 0.5 &&
              r.bottom <= dockTop + 0.5,
            height: r.height,
          };
        });
      const about = sheet.querySelector<HTMLElement>(
        '.layer-selector__about[aria-label="About Greenery"]'
      );
      const aboutBox = about?.getBoundingClientRect();
      const aboutHit = aboutBox
        ? document.elementFromPoint(
            aboutBox.left + aboutBox.width / 2,
            aboutBox.top + aboutBox.height / 2
          )
        : null;
      const cue = sheet.querySelector(".layer-selector__more-cue");
      const cueBox = cue?.getBoundingClientRect();
      const cueShown =
        !!cue &&
        getComputedStyle(cue).display !== "none" &&
        sheet.classList.contains("is-more");
      const textBits = [
        ...sheet.querySelectorAll<HTMLElement>(
          ".layer-selector__option-name, .layer-selector__option-desc"
        ),
      ].filter((el) => el.closest("details:not([open])") === null);
      const cueHitsText =
        cueShown && cueBox
          ? textBits.some((el) => {
              const r = el.getBoundingClientRect();
              const top = Math.max(r.top, listBox.top);
              const bottom = Math.min(r.bottom, listBox.bottom);
              if (bottom <= top + 0.5) return false;
              return !(
                bottom <= cueBox.top + 0.5 ||
                top >= cueBox.bottom - 0.5 ||
                r.right <= cueBox.left + 0.5 ||
                r.left >= cueBox.right - 0.5
              );
            })
          : false;
      const lastFull = names.filter((row) => row.fully).at(-1);
      const lastEl = [
        ...sheet.querySelectorAll<HTMLElement>(".layer-selector__option"),
      ].find(
        (el) =>
          (el.querySelector(".layer-selector__option-name")?.textContent ??
            "") === lastFull?.name
      );
      const lastBox = lastEl?.getBoundingClientRect();
      const lastHit = lastBox
        ? document.elementFromPoint(
            lastBox.left + 24,
            lastBox.top + lastBox.height / 2
          )
        : null;
      const moreSummary = sheet.querySelector(
        ".layer-selector__more > summary"
      );
      const advancedSummary = sheet.querySelector(
        ".layer-selector__advanced > summary"
      );
      return {
        fully: names.filter((row) => row.fully).map((row) => row.name),
        minHeight: Math.min(...names.map((row) => row.height)),
        aboutReachable: !!about && !!aboutHit && about.contains(aboutHit),
        lastReachable: !!lastEl && !!lastHit && lastEl.contains(lastHit),
        cueVisible: cueShown,
        cueText: (cue?.textContent ?? "").trim(),
        cueHitsText,
        moreDisplay: moreSummary
          ? getComputedStyle(moreSummary).display
          : "missing",
        advancedDisplay: advancedSummary
          ? getComputedStyle(advancedSummary).display
          : "missing",
      };
    });
    expect(seen).not.toBeNull();
    expect(seen!.fully).toContain("Satellite photo");
    expect(seen!.fully).toContain("Greenery");
    expect(seen!.fully).toContain("Rain & snow");
    expect(seen!.fully).toContain("Night lights");
    if (phone.height >= 844) {
      expect(seen!.fully).toContain("Surface water");
      expect(seen!.fully).toContain("Smoke & dust");
      expect(seen!.fully).toContain("Snow cover");
    } else {
      expect(seen!.fully.length).toBeGreaterThanOrEqual(4);
    }
    expect(seen!.minHeight).toBeGreaterThanOrEqual(44);
    expect(seen!.aboutReachable).toBe(true);
    expect(seen!.lastReachable).toBe(true);
    expect(seen!.cueVisible).toBe(true);
    expect(seen!.cueText).toBe("More views");
    expect(seen!.cueText).not.toContain("\u2014");
    expect(seen!.cueHitsText).toBe(false);
    expect(seen!.moreDisplay).not.toBe("flex");
    expect(seen!.advancedDisplay).not.toBe("flex");
  });
}

test("the phone sheet says when more views sit below", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await page.locator(".layer-selector__trigger").click();
  const panel = page.locator(".layer-selector__panel.is-open");
  await expect(panel).toBeVisible();
  await expect(panel).toHaveClass(/is-more/);
  await expect(page.locator(".layer-selector__more-cue")).toBeVisible();

  const list = page.locator(".layer-selector__scroll");
  await list.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await expect(panel).not.toHaveClass(/is-more/);
  await expect(page.locator(".layer-selector__more-cue")).toBeHidden();

  await list.evaluate((el) => {
    el.scrollTop = 0;
  });
  await page.locator(".layer-selector__more > summary").click();
  await list.evaluate((el) => {
    const last = [
      ...el.querySelectorAll<HTMLElement>(".layer-selector__option"),
    ].at(-1);
    last?.scrollIntoView({ block: "end" });
  });
  await expect(panel).not.toHaveClass(/is-more/);
  await expect(page.locator(".layer-selector__more-cue")).toBeHidden();
  const afterViews = await page.evaluate(() => {
    const sheet = document.querySelector(".layer-selector__panel");
    const scroller = document.querySelector(".layer-selector__scroll");
    const advanced = document.querySelector(".layer-selector__advanced");
    const last = [
      ...document.querySelectorAll<HTMLElement>(".layer-selector__option"),
    ].at(-1);
    if (!sheet || !scroller || !advanced || !last) return null;
    const listBox = scroller.getBoundingClientRect();
    const lastBox = last.getBoundingClientRect();
    const advancedBox = advanced.getBoundingClientRect();
    return {
      lastVisible: lastBox.bottom <= listBox.bottom + 1,
      advancedBelow: advancedBox.top >= listBox.bottom - 1,
      cueOn: sheet.classList.contains("is-more"),
    };
  });
  expect(afterViews).not.toBeNull();
  expect(afterViews!.lastVisible).toBe(true);
  expect(afterViews!.cueOn).toBe(false);

  await list.evaluate((el) => {
    el.scrollTop = 0;
  });
  await page
    .locator(".layer-selector__about[aria-label='About Greenery']")
    .click();
  await expect(page.locator(".layer-selector__panel")).not.toHaveClass(
    /is-open/
  );
});

test("Close stays on screen after the phone list scrolls", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await page.locator(".layer-selector__trigger").click();
  const panel = page.locator(".layer-selector__panel.is-open");
  await expect(panel).toBeVisible();

  await page.locator(".layer-selector__scroll").evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await expect(page.locator(".layer-selector__close")).toBeVisible();

  const closeClear = await page.evaluate(() => {
    const close = document.querySelector(".layer-selector__close");
    const sheet = document.querySelector(".layer-selector__panel");
    if (!close || !sheet) return null;
    const closeBox = close.getBoundingClientRect();
    const list = sheet.querySelector(".layer-selector__scroll");
    const listBox = list?.getBoundingClientRect();
    const hit = document.elementFromPoint(
      closeBox.left + closeBox.width / 2,
      closeBox.top + closeBox.height / 2
    );
    const texts = [
      ...sheet.querySelectorAll<HTMLElement>(
        ".layer-selector__option-name, .layer-selector__option-desc"
      ),
    ];
    const coversText = texts.some((el) => {
      const r = el.getBoundingClientRect();
      const top = listBox ? Math.max(r.top, listBox.top) : r.top;
      const bottom = listBox ? Math.min(r.bottom, listBox.bottom) : r.bottom;
      if (bottom <= top + 0.5) return false;
      if (bottom < closeBox.top || top > closeBox.bottom) return false;
      return !(
        r.right <= closeBox.left + 0.5 || r.left >= closeBox.right - 0.5
      );
    });
    return {
      onScreen:
        closeBox.top >= 0 &&
        closeBox.bottom <= window.innerHeight &&
        closeBox.height > 0,
      hittable: !!hit && close.contains(hit),
      coversText,
    };
  });
  expect(closeClear).not.toBeNull();
  expect(closeClear!.onScreen).toBe(true);
  expect(closeClear!.hittable).toBe(true);
  expect(closeClear!.coversText).toBe(false);

  await page.locator(".layer-selector__close").click();
  await expect(page.locator(".layer-selector__panel")).not.toHaveClass(
    /is-open/
  );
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

  await page.locator(".layer-selector__scroll").evaluate((el) => {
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

  await page.locator(".layer-selector__advanced summary").click();
  await expect(
    page.locator(".layer-selector__advanced-line").first()
  ).toBeVisible();
});
