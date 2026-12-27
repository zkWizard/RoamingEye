import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const drawer = readFileSync(new URL("./drawer.ts", import.meta.url), "utf8");

describe("happening now layout", () => {
  it("wraps filter tabs on a laptop so every filter stays reachable", () => {
    expect(css).toMatch(
      /\n\.happening-now__tabs \{[^}]*flex-wrap: wrap;[^}]*\}/s
    );
    expect(css).not.toMatch(
      /\n\.happening-now__tabs \{[^}]*overflow-x: auto;/s
    );
  });

  it("lets phone tabs scroll sideways and fade the cut edge", () => {
    expect(css).toMatch(
      /@media \(max-width: 540px\) \{[\s\S]*\.happening-now__tabs \{[^}]*flex-wrap: nowrap;[^}]*overflow-x: auto;/
    );
    expect(css).toContain('.happening-now__tabs[data-overflow="end"]');
    expect(css).toContain("#000 calc(100% - 1.6rem)");
  });

  it("lets the drawer body scroll without clipping the detail card", () => {
    expect(css).toMatch(/\.happening-now__body \{[^}]*overflow: auto;/s);
    expect(css).toMatch(/\.happening-now-drawer \{[^}]*overflow: hidden;/s);
    expect(css).not.toMatch(
      /\.happening-now-drawer,\n\.happening-now-detail \{[^}]*overflow: hidden;/s
    );
    expect(css).toMatch(
      /\.happening-now__detail-card \{[^}]*max-height: inherit;[^}]*overflow: auto;/s
    );
    expect(css).toContain(
      "bottom: calc(var(--phone-readout-gap, 10.5rem) + 0.55rem);"
    );
  });

  it("keeps tab and list scroll when the drawer repaints", () => {
    expect(drawer).toContain("tabScroll");
    expect(drawer).toContain("bodyScroll");
    expect(drawer).toContain("keepSelectedTabInView");
    expect(drawer).toContain("scrollLeft = tabScroll");
    expect(drawer).toContain("scrollTop = bodyScroll");
  });
});
