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
    const list = document.querySelector(".happening-now__list");
    const first = document.querySelector(".happening-now__item");
    const firstBox = first?.getBoundingClientRect() ?? null;
    const drawer = box("#happening-now-drawer");
    const dock = box(".overlay--bottom");
    return {
      drawer,
      dock,
      tabsHeight: tabs?.getBoundingClientRect().height ?? 0,
      tabsWrap: tabs ? getComputedStyle(tabs).flexWrap : "",
      listOverflow: list ? getComputedStyle(list).overflowY : "",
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
    expect(layout.listOverflow).toMatch(/auto|scroll/);
    expect(layout.firstCardVisible).toBe(true);
    expect(layout.headlines.some((line) => /\bin Earth\b/i.test(line))).toBe(
      false
    );
    expect(layout.tabs.join(" ")).not.toMatch(/Storms 0/);

    const list = page.locator(".happening-now__list");
    if (await list.count()) {
      const scrolled = await list.evaluate((el) => {
        const before = el.scrollTop;
        el.scrollTop = 80;
        return { before, after: el.scrollTop, height: el.clientHeight };
      });
      expect(scrolled.height).toBeGreaterThan(40);
    }
  });
}
