import { describe, expect, it } from "vitest";
import { myPlacesDesktopLayout, myPlacesPhoneLayout } from "./layout";

describe("My Places layout", () => {
  it("parks a laptop drawer under Explore and above the camera row", () => {
    const layout = myPlacesDesktopLayout({
      viewportHeight: 800,
      exploreBottom: 167,
      actionsBottom: 114,
      compassTop: 543,
      dockTop: 596,
    });
    expect(layout.top).toBe(175);
    expect(layout.top + layout.maxHeight).toBeLessThanOrEqual(535);
  });

  it("keeps a phone drawer above the timeline and beside the camera stack", () => {
    const layout = myPlacesPhoneLayout({
      viewportHeight: 844,
      searchBottom: 106,
      discoverBottom: 106,
      surpriseBottom: 149,
      exploreBottom: 201,
      cameraRight: 113,
      dockTop: 620,
      attributionTop: 798,
    });
    expect(layout.left).toBe(121);
    expect(layout.bottom).toBe(232);
    expect(844 - layout.bottom - layout.maxHeight).toBeGreaterThanOrEqual(201);
  });
});
