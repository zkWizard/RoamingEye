import { describe, expect, it } from "vitest";
import { TOUR_MARK, tourProgress, wrapCaption } from "./tourRecord";

describe("tourProgress", () => {
  it("counts shots from one and fills the bar as the tour advances", () => {
    expect(tourProgress(0, 4)).toEqual({
      shot: 1,
      count: 4,
      fraction: 0.25,
      label: "Shot 1 of 4",
    });
    expect(tourProgress(1, 4).label).toBe("Shot 2 of 4");
    expect(tourProgress(3, 4).fraction).toBe(1);
  });

  it("stays inside the tour when the index runs past the end", () => {
    expect(tourProgress(9, 4).shot).toBe(4);
    expect(tourProgress(-3, 4).shot).toBe(1);
  });

  it("treats a missing scene as a single shot", () => {
    expect(tourProgress(0, 0)).toEqual({
      shot: 1,
      count: 1,
      fraction: 1,
      label: "Shot 1 of 1",
    });
  });
});

describe("wrapCaption", () => {
  const width = (sample: string) => sample.length * 10;

  it("keeps a short line whole", () => {
    expect(wrapCaption("Smoke builds", width, 200, 2)).toEqual([
      "Smoke builds",
    ]);
  });

  it("wraps onto a second line", () => {
    expect(wrapCaption("Smoke builds through June", width, 140, 2)).toEqual([
      "Smoke builds",
      "through June",
    ]);
  });

  it("ends the last line with an ellipsis when words remain", () => {
    const lines = wrapCaption(
      "Smoke builds through June and spreads",
      width,
      160,
      1
    );
    expect(lines).toHaveLength(1);
    expect(lines[0].endsWith("…")).toBe(true);
    expect(width(lines[0])).toBeLessThanOrEqual(160);
  });
});

describe("TOUR_MARK", () => {
  it("is the small name burned into a tour video", () => {
    expect(TOUR_MARK).toBe("RoamingEye");
  });
});
