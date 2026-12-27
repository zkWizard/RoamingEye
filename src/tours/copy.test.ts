import { describe, expect, it } from "vitest";
import {
  hasTourDash,
  hasTourJargon,
  isOneSentence,
  stopCountLabel,
} from "./copy";
import { tourKeyAction, tourKeyTargetBlocked } from "./keys";
import {
  tourDesktopLayout,
  tourLayoutIsDesktop,
  tourPhonePickerLayout,
  tourPhonePlayLayout,
} from "./layout";
import { LEFT_COLUMN_GAP } from "../lib/leftColumn";

describe("tour copy rules", () => {
  it("accepts one everyday sentence and rejects jargon or dashes", () => {
    expect(isOneSentence("City lights trace the Nile after dark.")).toBe(true);
    expect(isOneSentence("Two sentences. Still going.")).toBe(false);
    expect(hasTourJargon("Watch the NDVI colours")).toBe(true);
    expect(hasTourJargon("Watch the greenery")).toBe(false);
    expect(hasTourDash("Night lights")).toBe(false);
    expect(hasTourDash("Night lights \u2014 Cairo")).toBe(true);
    expect(stopCountLabel(5)).toBe("5 stops");
  });
});

describe("tour keyboard", () => {
  it("maps arrows and Escape, and leaves typing alone", () => {
    expect(tourKeyAction("ArrowLeft")).toBe("prev");
    expect(tourKeyAction("ArrowRight")).toBe("next");
    expect(tourKeyAction("Escape")).toBe("close");
    expect(tourKeyAction("Enter")).toBeNull();
    expect(tourKeyTargetBlocked(null)).toBe(false);
  });
});

describe("tour desktop layout", () => {
  const desk = {
    viewportWidth: 1280,
    viewportHeight: 800,
    floorTop: 76,
    exploreBottom: 167,
    compassTop: 430,
    dockTop: 484,
  };

  it("parks the Tours panel under Explore and above the compass", () => {
    const layout = tourDesktopLayout(desk);
    expect(layout).not.toBeNull();
    expect(layout!.top).toBe(177);
    expect(layout!.top).toBeGreaterThan(desk.exploreBottom);
    expect(layout!.top + layout!.maxHeight).toBeLessThanOrEqual(
      desk.compassTop - LEFT_COLUMN_GAP
    );
  });

  it("leaves the phone sheet to CSS", () => {
    expect(tourLayoutIsDesktop(1280)).toBe(true);
    expect(tourLayoutIsDesktop(390)).toBe(false);
    expect(
      tourDesktopLayout({ ...desk, viewportWidth: 390, viewportHeight: 844 })
    ).toBeNull();
  });

  it("parks the phone picker above the camera stack", () => {
    const layout = tourPhonePickerLayout({
      viewportHeight: 844,
      exploreBottom: 158,
      compassTop: 414,
      dockTop: 616,
    });
    expect(layout.bottom).toBe(844 - 414 + 8);
    expect(layout.maxHeight).toBe(414 - 8 - 168);
    expect(844 - layout.bottom).toBeLessThanOrEqual(414);
  });

  it("keeps phone cameras under Explore and above the tour card", () => {
    const layout = tourPhonePlayLayout({
      viewportHeight: 844,
      exploreBottom: 201,
      dockTop: 620,
      cameraHeight: 193,
      barHeight: 202,
    });
    expect(layout.barBottom).toBe(844 - 620 + 8);
    expect(layout.barMaxHeight).toBe(202);
    const barTop = 844 - layout.barBottom - 202;
    const cameraTop = 844 - layout.cameraBottom - 193;
    expect(cameraTop).toBeGreaterThanOrEqual(201 + 8);
    expect(cameraTop + 193).toBeLessThanOrEqual(barTop - 8);
    expect(layout.cameraBottom).toBe(layout.barBottom + 202 + 8);
  });
});
