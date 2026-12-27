import { describe, expect, it } from "vitest";
import { countryDesktopLayout, countryPhoneLayout } from "./layout";

describe("Countries layout", () => {
  it("parks a laptop card under Explore and above the camera row", () => {
    const layout = countryDesktopLayout({
      viewportHeight: 800,
      exploreBottom: 167,
      actionsBottom: 114,
      compassTop: 540,
      dockTop: 596,
    });
    expect(layout.top).toBe(175);
    expect(layout.top + layout.maxHeight).toBeLessThanOrEqual(532);
  });

  it("keeps a phone card above the timeline and beside the camera stack", () => {
    const layout = countryPhoneLayout({
      viewportHeight: 844,
      searchBottom: 106,
      discoverBottom: 106,
      surpriseBottom: 149,
      exploreBottom: 250,
      cameraRight: 113,
      dockTop: 620,
      attributionTop: 798,
    });
    expect(layout.left).toBe(121);
    expect(layout.bottom).toBe(232);
    expect(844 - layout.bottom - layout.maxHeight).toBeGreaterThanOrEqual(250);
  });
});
