import { test, expect } from "@playwright/test";
import { awaitAppInteractive } from "./boot";

/**
 * The compact dock used to hide every year under the scrubber. The ruler
 * already skips years so the ones that remain fit, and a phone reader can
 * see which decade they are dragging through.
 */

const PHONES = [
  { name: "390x844", width: 390, height: 844 },
  { name: "360x780", width: 360, height: 780 },
];

for (const phone of PHONES) {
  test(`year numbers show under the scrubber at ${phone.name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: phone.width, height: phone.height });
    await page.goto("/");
    await awaitAppInteractive(page);

    const ruler = await page.evaluate(() => {
      const labels = [
        ...document.querySelectorAll<HTMLElement>(".timeline__year"),
      ].map((el) => ({
        text: el.textContent ?? "",
        box: el.getBoundingClientRect(),
        display: getComputedStyle(el).display,
      }));
      const credits = document
        .querySelector(".attribution")
        ?.getBoundingClientRect();
      let minGap = Infinity;
      const sorted = labels
        .map((label) => label.box)
        .sort((a, b) => a.left - b.left);
      for (let i = 1; i < sorted.length; i += 1) {
        minGap = Math.min(minGap, sorted[i].left - sorted[i - 1].right);
      }
      const lowest = Math.max(...labels.map((label) => label.box.bottom));
      return {
        count: labels.length,
        display: labels[0]?.display ?? "missing",
        texts: labels.map((label) => label.text),
        minGap: minGap === Infinity ? null : minGap,
        overlapsCredits: credits ? lowest > credits.top + 1 : false,
        // The "now" end of the track, where the handle rests, has to stay
        // inside the sheet with the same side room as the left end.
        trackRight:
          document.querySelector(".timeline__track")?.getBoundingClientRect()
            .right ?? 0,
        viewportWidth: window.innerWidth,
      };
    });

    expect(ruler.count).toBeGreaterThan(2);
    expect(ruler.display).not.toBe("none");
    expect(ruler.minGap).toBeGreaterThan(8);
    expect(ruler.overlapsCredits).toBe(false);
    expect(ruler.trackRight).toBeLessThanOrEqual(ruler.viewportWidth - 12);
  });
}
