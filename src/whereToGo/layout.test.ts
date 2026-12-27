import { describe, expect, it } from "vitest";
import { finderDesktopLayout, finderPhoneLayout } from "./layout";

describe("where to go layout", () => {
  it("parks a laptop finder under Explore and above the camera row", () => {
    const layout = finderDesktopLayout({
      viewportHeight: 800,
      exploreBottom: 167,
      actionsBottom: 114,
      todayBottom: null,
      compassTop: 543,
      dockTop: 596,
    });
    expect(layout.top).toBe(175);
    expect(layout.top + layout.maxHeight).toBeLessThanOrEqual(535);
  });

  it("gives a phone finder the full width above the timeline", () => {
    const layout = finderPhoneLayout({
      viewportHeight: 844,
      searchBottom: 106,
      discoverBottom: 106,
      surpriseBottom: 149,
      exploreBottom: 201,
      todayBottom: null,
      cameraTop: null,
      dockTop: 620,
      attributionTop: 798,
    });
    expect(layout.left).toBe(9);
    expect(layout.bottom).toBe(232);
    expect(844 - layout.bottom - layout.maxHeight).toBeGreaterThanOrEqual(201);
  });

  it("keeps a phone landing card above the camera stack", () => {
    const layout = finderPhoneLayout({
      viewportHeight: 844,
      searchBottom: 106,
      discoverBottom: 106,
      surpriseBottom: 149,
      exploreBottom: 201,
      todayBottom: null,
      cameraTop: 414,
      dockTop: 620,
      attributionTop: 798,
    });
    expect(layout.left).toBe(9);
    expect(layout.bottom).toBe(438);
    expect(844 - layout.bottom).toBeLessThanOrEqual(414);
  });
});
