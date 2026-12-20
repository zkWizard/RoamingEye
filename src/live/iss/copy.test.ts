import { describe, expect, it } from "vitest";
import {
  formatAltitude,
  formatLight,
  formatSpeed,
  formatWhere,
  sparePathNote,
} from "./copy";
import { flyingOver, oceanRegion } from "./place";
import { stationInSunlight } from "./sunlight";
import { subsolarPoint } from "../../lib/solar";

describe("plain station copy", () => {
  it("writes speed and height in everyday units", () => {
    expect(formatSpeed(27600)).toBe("About 17,100 mph / 27,600 km/h");
    expect(formatAltitude(408)).toBe("About 254 miles / 408 km");
  });

  it("names daylight and night shadow in plain words", () => {
    expect(formatLight(true)).toBe("In daylight");
    expect(formatLight(false)).toBe("In Earth's night shadow");
  });

  it("keeps a spare path note free of error language", () => {
    expect(sparePathNote(true)).toBe("");
    expect(sparePathNote(false)).toMatch(/usual path/);
    expect(sparePathNote(false)).not.toMatch(/error|fail|offline/i);
  });

  it("leaves a ready sentence alone", () => {
    expect(formatWhere("Near Tokyo, Japan")).toBe("Near Tokyo, Japan");
    expect(formatWhere("the South Pacific")).toBe(
      "Flying over the South Pacific"
    );
  });
});

describe("where the station is flying", () => {
  const noLand = (): string | null => null;

  it("names the South Pacific", () => {
    expect(oceanRegion(-22, -140)).toBe("South Pacific");
    expect(flyingOver(-22, -140, noLand)).toBe("Flying over the South Pacific");
  });

  it("names a nearby city", () => {
    expect(
      flyingOver(35.7, 139.8, () => "Japan", [
        { name: "Tokyo", lat: 35.68, lon: 139.76, country: "Japan" },
      ])
    ).toBe("Near Tokyo, Japan");
  });

  it("names the land under the station", () => {
    expect(flyingOver(-10, -55, () => "Brazil")).toBe("Flying over Brazil");
  });
});

describe("station sunlight", () => {
  it("is in daylight over the subsolar point and dark on the far side", () => {
    const date = new Date(Date.UTC(2026, 5, 21, 12, 0, 0));
    const sun = subsolarPoint(date);
    expect(stationInSunlight(sun.lat, sun.lon, 408, date)).toBe(true);
    const nightLon = sun.lon > 0 ? sun.lon - 180 : sun.lon + 180;
    expect(stationInSunlight(-sun.lat, nightLon, 408, date)).toBe(false);
  });
});
