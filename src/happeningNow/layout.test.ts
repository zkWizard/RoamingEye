import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");

describe("happening now layout", () => {
  it("keeps filter tabs on one scrolling row", () => {
    expect(css).toContain(".happening-now__tabs");
    expect(css).toMatch(
      /\.happening-now__tabs \{[^}]*flex-wrap: nowrap;[^}]*overflow-x: auto;/s
    );
  });

  it("lets the live list scroll inside the drawer", () => {
    expect(css).toMatch(/\.happening-now__list \{[^}]*overflow: auto;/s);
    expect(css).toContain(".happening-now-drawer");
    expect(css).toMatch(
      /\.happening-now-drawer,\n\.happening-now-detail \{[^}]*overflow: hidden;/s
    );
  });
});
