import { describe, expect, it } from "vitest";
import { scrollToRevealTab, tabOverflow } from "./scroll";

describe("happening now tab scroll", () => {
  it("reports which side of the tab row is still hidden", () => {
    expect(tabOverflow(0, 200, 200)).toBe("none");
    expect(tabOverflow(0, 320, 200)).toBe("end");
    expect(tabOverflow(120, 320, 200)).toBe("start");
    expect(tabOverflow(40, 320, 200)).toBe("both");
  });

  it("scrolls just far enough to bring a cut-off tab into view", () => {
    expect(scrollToRevealTab(0, 10, 50, 0, 200)).toBe(0);
    expect(scrollToRevealTab(0, 180, 240, 0, 200)).toBe(40);
    expect(scrollToRevealTab(80, 10, 50, 40, 240)).toBe(50);
  });
});
