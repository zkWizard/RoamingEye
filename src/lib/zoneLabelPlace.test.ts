import { describe, expect, it } from "vitest";
import { OCEAN_LABELS } from "./atlasLabels";
import {
  COUNTRY_NAME_ANCHORS,
  formatZoneClockLabel,
  layoutZoneLabels,
  placeNameAnchors,
} from "./zoneLabelPlace";

const NOON = Date.UTC(2026, 5, 1, 12, 0, 0);

describe("time zone clock labels", () => {
  it("says the local time and leaves the UTC letters off", () => {
    expect(formatZoneClockLabel(NOON, 9)).toBe("9:00 pm");
    expect(formatZoneClockLabel(NOON, -5)).toBe("7:00 am");
    expect(formatZoneClockLabel(NOON, 5.5)).toBe("5:30 pm");
    expect(formatZoneClockLabel(NOON, 0)).toBe("12:00 pm");
  });

  it("does not use a dash of any kind", () => {
    expect(formatZoneClockLabel(NOON, -3.5)).not.toMatch(/\u2014|\u2013|UTC/);
    expect(formatZoneClockLabel(NOON, -3.5)).toBe("8:30 am");
  });
});

describe("time zone label layout", () => {
  const viewport = { width: 1440, height: 900 };
  const point = {
    x: 400,
    y: 400,
    facing: 0.9,
    text: "3:00 pm",
  };

  it("keeps a label that already sits in the open", () => {
    const placed = layoutZoneLabels({
      points: [point],
      viewport,
      obstacles: [{ left: 1100, top: 40, right: 1420, bottom: 860 }],
      marks: [],
    });
    expect(placed[0]).toEqual({ index: 0, x: 400, y: 400 });
  });

  it("hides a label trapped on the side panel", () => {
    const placed = layoutZoneLabels({
      points: [{ ...point, x: 1250, y: 400 }],
      viewport,
      obstacles: [{ left: 1100, top: 40, right: 1420, bottom: 860 }],
      marks: [],
    });
    expect(placed[0]).toBeNull();
  });

  it("steps a label off a country name", () => {
    const placed = layoutZoneLabels({
      points: [point],
      viewport,
      obstacles: [],
      marks: [{ x: 400, y: 400, radius: 48 }],
    });
    const spot = placed[0];
    expect(spot).not.toBeNull();
    if (!spot) return;
    expect(Math.hypot(spot.x - 400, spot.y - 400)).toBeGreaterThan(40);
  });

  it("keeps two close times from stacking", () => {
    const placed = layoutZoneLabels({
      points: [point, { x: 410, y: 406, facing: 0.7, text: "4:00 pm" }],
      viewport,
      obstacles: [],
      marks: [],
    });
    const first = placed[0];
    const second = placed[1];
    expect(first).not.toBeNull();
    expect(second).not.toBeNull();
    if (!first || !second) return;
    expect(Math.hypot(first.x - second.x, first.y - second.y)).toBeGreaterThan(
      20
    );
  });

  it("drops a label on the far side of the globe", () => {
    const placed = layoutZoneLabels({
      points: [{ ...point, facing: 0.05 }],
      viewport,
      obstacles: [],
      marks: [],
    });
    expect(placed[0]).toBeNull();
  });
});

describe("place name anchors", () => {
  it("covers the oceans the borders overlay names", () => {
    const anchors = placeNameAnchors();
    for (const ocean of OCEAN_LABELS) {
      expect(anchors).toContainEqual(
        expect.objectContaining({ name: ocean.name, lat: ocean.lat })
      );
    }
  });

  it("includes the large countries a visitor reads on the globe", () => {
    const names = COUNTRY_NAME_ANCHORS.map((place) => place.name);
    for (const name of ["Algeria", "Egypt", "Japan", "Brazil"]) {
      expect(names).toContain(name);
    }
  });
});
