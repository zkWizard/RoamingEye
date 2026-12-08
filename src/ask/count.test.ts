import { describe, expect, it } from "vitest";
import { countInGeometry, countWhere, inLonLatBox, namesMatch } from "./count";

describe("countWhere", () => {
  const points = [
    { lat: -25, lon: 135, date: "2026-12-07" },
    { lat: -33, lon: 151, date: "2026-12-07" },
    { lat: 34, lon: -118, date: "2026-12-06" },
  ];

  it("counts points whose country name matches", () => {
    const australia = countWhere(points, (lat) => lat < 0);
    expect(australia).toEqual({ count: 2, date: "2026-12-07" });
  });

  it("counts points inside a polygon", () => {
    const box = countInGeometry(points, {
      type: "Polygon",
      coordinates: [
        [
          [130, -40],
          [150, -40],
          [150, -20],
          [130, -20],
          [130, -40],
        ],
      ],
    });
    expect(box.count).toBe(1);
  });

  it("treats a date-line box as one region", () => {
    expect(inLonLatBox(0, 170, [-10, 10, 160, -160])).toBe(true);
    expect(inLonLatBox(0, 0, [-10, 10, 160, -160])).toBe(false);
    expect(inLonLatBox(-25, 135, [-45, -10, 110, 155])).toBe(true);
  });

  it("matches a country and a longer official name", () => {
    expect(namesMatch("Australia", "australia")).toBe(true);
    expect(namesMatch("United States of America", "united states")).toBe(true);
    expect(namesMatch("Nigeria", "niger")).toBe(false);
    expect(namesMatch("Niger", "niger")).toBe(true);
  });
});
