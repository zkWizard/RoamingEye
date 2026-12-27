import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const rail = readFileSync(
  new URL("./leftRailStack.ts", import.meta.url),
  "utf8"
);
const main = readFileSync(new URL("../main.ts", import.meta.url), "utf8");

describe("layout overlap review guards", () => {
  it("keeps the phone camera row on its resting line beside a search card", () => {
    const start = css.indexOf(
      "The search card is full width. Keep N on its resting row"
    );
    expect(start).toBeGreaterThan(-1);
    const block = css.slice(start, start + 700);
    expect(block).toContain(
      "bottom: calc(var(--phone-readout-gap, 8.5rem) + 0.55rem);"
    );
    expect(block).toContain(".tilt-dock");
    expect(block).not.toContain(".corner-stack");
    expect(block).not.toContain(".data-delay-stack");
    expect(block).not.toContain("--tilt-dock-bottom");
  });

  it("keeps the close-up Near here chip while Draw region is open", () => {
    expect(css).toContain(
      "body:has(#app.is-draw-summary) .near-here:not(.is-chip)"
    );
    expect(css).not.toContain("body:has(#app.is-draw-summary) .near-here,");
  });

  it("hides the close place name on Draw only for a phone", () => {
    expect(css).toContain(
      "On a phone the close place name sits on the Draw chart."
    );
    const phoneHide = css.slice(
      css.indexOf("On a phone the close place name sits on the Draw chart.")
    );
    expect(phoneHide).toContain("@media (max-width: 540px)");
    expect(phoneHide).toContain("#close-place");
  });

  it("parks the imagery failure notice above the lifted place name", () => {
    expect(css).toContain(
      "bottom: calc(max(12.5rem, var(--timeline-dock-clear, 16rem)) + 2.9rem);"
    );
  });

  it("lets the phone place card cap follow the dock and the place name", () => {
    expect(rail).toContain('"#controls"');
    expect(rail).toContain('".overlay--bottom"');
    expect(main).toContain("roamingeye:left-rail");
    expect(main).toContain("--phone-readout-gap");
  });
});
