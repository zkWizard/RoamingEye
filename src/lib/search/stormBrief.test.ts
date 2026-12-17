import { describe, expect, it } from "vitest";
import {
  nearestLandLine,
  stormHeadingLine,
  stormSearchCopy,
  stormStrengthLine,
  STORM_SEARCH_NOTE,
} from "./stormBrief";

describe("storm search words", () => {
  it("says hurricane or storm, with the wind in miles an hour", () => {
    expect(stormStrengthLine(90, "HU")).toBe(
      "Hurricane, winds about 104 miles an hour"
    );
    expect(stormStrengthLine(45, "TS")).toBe(
      "Storm, winds about 52 miles an hour"
    );
    expect(stormStrengthLine(null, "TS")).toBe("Storm");
  });

  it("says which way the storm is heading", () => {
    expect(stormHeadingLine(270, 12)).toBe(
      "Heading toward the west, 12 miles an hour"
    );
    expect(stormHeadingLine(null, null)).toBe("Heading not reported");
  });

  it("names the nearest land and keeps the storm note plain", () => {
    const copy = stormSearchCopy(
      {
        name: "Bertrand",
        lat: 18,
        lon: -60,
        intensityKnots: 50,
        classification: "TS",
        movementDirDeg: 300,
        movementSpeedMph: 8,
      },
      ["Ada"],
      [{ name: "Barbados", lat: 13.1, lon: -59.6 }]
    );
    expect(copy.title).toBe("Bertrand");
    expect(copy.note).toBe(STORM_SEARCH_NOTE);
    expect(copy.lines[0]).toMatch(/^Storm, winds about /);
    expect(copy.lines[2]).toMatch(/Nearest land is near Barbados/);
    expect(copy.lines[3]).toBe("Also in view: Ada.");
    const text = `${copy.title} ${copy.note} ${copy.lines.join(" ")}`;
    expect(text).not.toMatch(/cyclone|NDVI|magnitude|knots/i);
  });

  it("says when no city list is available", () => {
    expect(nearestLandLine(10, 10, [])).toBe("Nearest land is not listed");
  });
});
