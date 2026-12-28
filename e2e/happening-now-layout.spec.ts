import { expect, test, type Page } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * Live Review 22: fire cards named Earth, Storms 0 with no plain empty
 * line on the All view, and a phone list whose third card sat under the
 * timeline.
 */

async function openHappeningNow(page: Page, phone: boolean): Promise<void> {
  if (phone) {
    await page.locator("#discover-open").click();
    await page.locator('[data-discover="happening"]').click();
  } else {
    await page.locator("#happening-now").click();
  }
  await expect(page.locator("#happening-now-drawer")).toBeVisible();
  await expect(page.locator(".happening-now__stamp")).toContainText("Updated", {
    timeout: 25_000,
  });
  await expect
    .poll(
      async () => page.locator(".happening-now__headline").allTextContents(),
      { timeout: 20_000 }
    )
    .toEqual(
      expect.arrayContaining([
        expect.stringMatching(/earthquake|burning|volcano|Station/i),
      ])
    );
}

async function drawerLayout(page: Page) {
  return page.evaluate(() => {
    const box = (sel: string) => {
      const el = document.querySelector(sel);
      if (!(el instanceof HTMLElement) || el.hidden) return null;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return null;
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
    };
    const tabs = document.querySelector(".happening-now__tabs");
    const body = document.querySelector(".happening-now__body");
    const first = document.querySelector(".happening-now__item");
    const firstBox = first?.getBoundingClientRect() ?? null;
    const drawer = box("#happening-now-drawer");
    const dock = box(".overlay--bottom");
    const tabBoxes = [...document.querySelectorAll(".happening-now__tab")].map(
      (el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
      }
    );
    return {
      drawer,
      dock,
      tabsHeight: tabs?.getBoundingClientRect().height ?? 0,
      tabsWrap: tabs ? getComputedStyle(tabs).flexWrap : "",
      tabsOverflow: tabs ? getComputedStyle(tabs).overflowX : "",
      tabsFade:
        tabs instanceof HTMLElement ? (tabs.dataset.overflow ?? "") : "",
      bodyOverflow: body ? getComputedStyle(body).overflowY : "",
      firstCardVisible:
        !!drawer &&
        !!firstBox &&
        firstBox.top >= drawer.top - 1 &&
        firstBox.bottom <= drawer.bottom + 1 &&
        firstBox.height > 24,
      headlines: [...document.querySelectorAll(".happening-now__headline")].map(
        (el) => el.textContent ?? ""
      ),
      tabs: [...document.querySelectorAll(".happening-now__tab")].map(
        (el) => el.textContent ?? ""
      ),
      tabBoxes,
    };
  });
}

test("fire cards name a real place and empty storms read clearly", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto("/");
  await awaitAppInteractive(page);
  await openHappeningNow(page, false);

  await page.locator('[data-filter="fires"]').click();
  await expect(page.locator(".happening-now__headline").first()).toBeVisible({
    timeout: 20_000,
  });
  const fireHeadlines = await page
    .locator(".happening-now__headline")
    .allTextContents();
  expect(fireHeadlines.length).toBeGreaterThan(0);
  for (const headline of fireHeadlines) {
    expect(headline).not.toMatch(/\bin Earth\b/i);
    expect(headline).toMatch(/burning in .+/i);
  }

  await page.locator('[data-filter="storms"]').click();
  const stormTab = page.locator('[data-filter="storms"]');
  const stormLabel = (await stormTab.textContent()) ?? "";
  if (/^No storms$/.test(stormLabel.trim()) || /Storms 0/.test(stormLabel)) {
    await expect(stormTab).toHaveText("No storms");
    await expect(page.locator("#happening-now-drawer")).toContainText(
      "No active storms right now."
    );
  } else {
    expect(stormLabel).toMatch(/^Storms [1-9]/);
    await expect(page.locator(".happening-now__item").first()).toBeVisible();
  }
});

for (const phone of [
  { name: "390x844", width: 390, height: 844 },
  { name: "360x640", width: 360, height: 640 },
]) {
  test(`phone Happening now list stays readable at ${phone.name}`, async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: phone.width, height: phone.height });
    await page.goto("/");
    await awaitAppInteractive(page);
    await openHappeningNow(page, true);

    const layout = await drawerLayout(page);
    expect(layout.drawer).toBeTruthy();
    expect(layout.dock).toBeTruthy();
    expect(layout.drawer!.bottom).toBeLessThanOrEqual(layout.dock!.top + 1);
    expect(layout.tabsWrap).toBe("nowrap");
    expect(layout.tabsHeight).toBeLessThan(56);
    expect(layout.bodyOverflow).toMatch(/auto|scroll/);
    expect(layout.firstCardVisible).toBe(true);
    expect(layout.headlines.some((line) => /\bin Earth\b/i.test(line))).toBe(
      false
    );
    expect(layout.tabs.join(" ")).not.toMatch(/Storms 0/);
    expect(layout.tabs.join(" ")).not.toMatch(/Station quiet/);
    expect(["end", "both"]).toContain(layout.tabsFade);

    const body = page.locator(".happening-now__body");
    if (await body.count()) {
      const scrolled = await body.evaluate((el) => {
        const before = el.scrollTop;
        el.scrollTop = 80;
        return { before, after: el.scrollTop, height: el.clientHeight };
      });
      expect(scrolled.height).toBeGreaterThan(40);
    }
  });
}

test("desktop Happening now keeps every filter on screen", async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await openHappeningNow(page, false);

  const layout = await drawerLayout(page);
  expect(layout.drawer).toBeTruthy();
  expect(layout.tabsWrap).toBe("wrap");
  expect(layout.tabsOverflow).not.toMatch(/auto|scroll/);
  expect(layout.tabBoxes.length).toBe(6);
  for (const tab of layout.tabBoxes) {
    expect(tab.left).toBeGreaterThanOrEqual(layout.drawer!.left - 1);
    expect(tab.right).toBeLessThanOrEqual(layout.drawer!.right + 1);
  }
  expect(layout.tabs.join(" ")).not.toMatch(/Station quiet/);
});

test("Happening now keeps list scroll across a refresh", async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await awaitAppInteractive(page);
  await openHappeningNow(page, true);

  const body = page.locator(".happening-now__body");
  await expect(body).toBeVisible();
  const before = await body.evaluate((el) => {
    if (el.scrollHeight <= el.clientHeight + 8) return 0;
    el.scrollTop = 64;
    return el.scrollTop;
  });
  test.skip(before < 20, "The live list is too short to scroll on this run.");
  await page.locator("[data-refresh]").click();
  await expect(page.locator(".happening-now__stamp")).toContainText("Updated", {
    timeout: 25_000,
  });
  await expect
    .poll(async () => body.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(20);
});

for (const view of [
  { name: "1280x720", width: 1280, height: 720, phone: false },
  { name: "360x640", width: 360, height: 640, phone: true },
]) {
  test(`Happening now detail card stays usable at ${view.name}`, async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: view.width, height: view.height });
    await page.goto("/");
    await awaitAppInteractive(page);
    await openHappeningNow(page, view.phone);
    await page.locator(".happening-now__item").first().click();
    const detail = page.locator("#happening-now-detail");
    await expect(detail).toBeVisible();
    const share = page.locator("[data-share-spot]");
    await expect(share).toBeVisible();
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const card = document.querySelector(".happening-now__detail-card");
          const dock = document.querySelector(".overlay--bottom");
          if (
            !(card instanceof HTMLElement) ||
            !(dock instanceof HTMLElement)
          ) {
            return false;
          }
          return (
            card.getBoundingClientRect().bottom <=
            dock.getBoundingClientRect().top + 1
          );
        })
      )
      .toBe(true);
    const layout = await page.evaluate(() => {
      const card = document.querySelector(".happening-now__detail-card");
      const host = document.querySelector("#happening-now-detail");
      const shareBtn = document.querySelector("[data-share-spot]");
      const over = document.querySelector("[data-over-time]");
      if (
        !(card instanceof HTMLElement) ||
        !(host instanceof HTMLElement) ||
        !(shareBtn instanceof HTMLElement)
      ) {
        return null;
      }
      const cardBox = card.getBoundingClientRect();
      const shareBox = shareBtn.getBoundingClientRect();
      const overBox =
        over instanceof HTMLElement ? over.getBoundingClientRect() : null;
      const dock = document.querySelector(".overlay--bottom");
      const dockTop =
        dock instanceof HTMLElement
          ? dock.getBoundingClientRect().top
          : window.innerHeight;
      const hostStyle = getComputedStyle(host);
      const usable = (box: DOMRect) =>
        box.height > 20 &&
        box.top >= cardBox.top - 1 &&
        box.bottom <= cardBox.bottom + 1 &&
        box.bottom <= dockTop + 1 &&
        box.bottom <= window.innerHeight + 1 &&
        box.top >= 0;
      return {
        hostOverflow: hostStyle.overflow,
        cardAboveDock: cardBox.bottom <= dockTop + 1,
        shareVisible: usable(shareBox),
        overVisible: !overBox || usable(overBox),
      };
    });
    expect(layout).toBeTruthy();
    expect(layout!.hostOverflow).toBe("visible");
    expect(layout!.cardAboveDock).toBe(true);
    expect(layout!.shareVisible).toBe(true);
    expect(layout!.overVisible).toBe(true);
  });
}
