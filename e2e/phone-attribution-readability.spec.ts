import { test, expect } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * On a phone the credits sit on the dock, not on the dark plate the shared
 * light ink was chosen for, and the line was cut off at the info button.
 */

const PHONES = [
  { name: "390x844", width: 390, height: 844 },
  { name: "360x780", width: 360, height: 780 },
];

for (const phone of PHONES) {
  test(`the phone credits wrap and use the dock colour at ${phone.name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: phone.width, height: phone.height });
    await page.goto("/");
    await awaitAppInteractive(page);

    const reading = await page.evaluate(() => {
      const row = document.querySelector<HTMLElement>(".attribution");
      const brief = document.querySelector<HTMLElement>(".attribution__brief");
      const brand = document.querySelector<HTMLElement>(".brand");
      if (!row || !brief || !brand) return null;
      const briefStyle = getComputedStyle(brief);
      const box = brief.getBoundingClientRect();
      return {
        color: getComputedStyle(row).color,
        dockColor: getComputedStyle(brand).color,
        whiteSpace: briefStyle.whiteSpace,
        text: brief.textContent ?? "",
        fullWidth: box.width >= brief.clientWidth - 1,
        lines: box.height,
        fontSize: parseFloat(getComputedStyle(row).fontSize),
      };
    });

    expect(reading).not.toBeNull();
    expect(reading!.color).toBe(reading!.dockColor);
    expect(reading!.whiteSpace).not.toBe("nowrap");
    expect(reading!.text).toContain("fires from public services");
    expect(reading!.fontSize).toBeGreaterThanOrEqual(12);
    expect(reading!.lines).toBeGreaterThan(16);
  });
}
