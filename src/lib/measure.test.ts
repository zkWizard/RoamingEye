import { describe, expect, it } from "vitest";
import { greatCircleDistance } from "./geo";
import {
  estimateFlightMinutes,
  formatDistanceCopy,
  formatFlightCopy,
  formatTimezoneCopy,
  greatCirclePath,
  hourOffsetFromLongitude,
  measureFrame,
  pathDistanceMeters,
  summarizeMeasure,
  timezoneHourDifference,
} from "./measure";
import { describeMeasureQuery, parseMeasureQuery } from "./measureSearch";

const TOKYO = { lat: 35.687, lon: 139.7495 };
const NEW_YORK = { lat: 40.7216, lon: -73.9957 };
const PARIS = { lat: 48.8566, lon: 2.3522 };
const LONDON = { lat: 51.5074, lon: -0.1278 };

describe("pathDistanceMeters", () => {
  it("is zero until two stops exist", () => {
    expect(pathDistanceMeters([])).toBe(0);
    expect(pathDistanceMeters([TOKYO])).toBe(0);
  });

  it("matches the London to New York hop", () => {
    const meters = pathDistanceMeters([LONDON, NEW_YORK]);
    const km = meters / 1000;
    expect(km).toBeGreaterThan(5500);
    expect(km).toBeLessThan(5600);
  });

  it("adds each extra stop", () => {
    const direct = pathDistanceMeters([TOKYO, NEW_YORK]);
    const viaParis = pathDistanceMeters([TOKYO, PARIS, NEW_YORK]);
    expect(viaParis).toBeGreaterThan(direct);
    const hop =
      greatCircleDistance(TOKYO.lat, TOKYO.lon, PARIS.lat, PARIS.lon) +
      greatCircleDistance(PARIS.lat, PARIS.lon, NEW_YORK.lat, NEW_YORK.lon);
    expect(viaParis).toBeCloseTo(hop, 4);
  });
});

describe("formatDistanceCopy", () => {
  it("prints miles and kilometres together", () => {
    expect(formatDistanceCopy(10_850_000)).toBe("10,850 km (6,742 mi)");
  });
});

describe("estimateFlightMinutes", () => {
  it("adds a takeoff and landing buffer to cruise time", () => {
    // 850 km at 850 km/h is one hour, plus 45 minutes on the ground.
    expect(estimateFlightMinutes(850_000, 2)).toBe(105);
  });

  it("adds a buffer for every extra stop", () => {
    const two = estimateFlightMinutes(1_700_000, 2);
    const three = estimateFlightMinutes(1_700_000, 3);
    expect(three).toBe(two + 45);
  });

  it("turns a Tokyo to New York hop into a long-haul day", () => {
    const meters = pathDistanceMeters([TOKYO, NEW_YORK]);
    const minutes = estimateFlightMinutes(meters, 2);
    expect(minutes).toBeGreaterThan(12 * 60);
    expect(minutes).toBeLessThan(15 * 60);
  });
});

describe("formatFlightCopy", () => {
  it("uses hours and minutes", () => {
    expect(formatFlightCopy(810)).toBe("About 13 hr 30 min by plane");
    expect(formatFlightCopy(120)).toBe("About 2 hr by plane");
    expect(formatFlightCopy(40)).toBe("About 40 min by plane");
  });
});

describe("timezone copy", () => {
  it("reads Tokyo and New York as about 14 hours apart", () => {
    expect(hourOffsetFromLongitude(TOKYO.lon)).toBe(9);
    expect(hourOffsetFromLongitude(NEW_YORK.lon)).toBe(-5);
    expect(timezoneHourDifference(TOKYO.lon, NEW_YORK.lon)).toBe(14);
    expect(formatTimezoneCopy(14)).toBe("About 14 hours apart");
  });

  it("says when two places share a clock", () => {
    expect(formatTimezoneCopy(0)).toBe("Same time zone");
    expect(formatTimezoneCopy(1)).toBe("About 1 hour apart");
  });
});

describe("summarizeMeasure", () => {
  it("stays empty until two stops exist", () => {
    expect(summarizeMeasure([TOKYO])).toBeNull();
  });

  it("includes the time-zone line only for two stops", () => {
    const pair = summarizeMeasure([TOKYO, NEW_YORK]);
    expect(pair?.timezoneCopy).toBe("About 14 hours apart");
    expect(pair?.distanceCopy).toMatch(/km/);
    expect(pair?.distanceCopy).toMatch(/mi/);
    expect(pair?.flightCopy).toMatch(/by plane/);
    const trip = summarizeMeasure([TOKYO, PARIS, NEW_YORK]);
    expect(trip?.timezoneCopy).toBeNull();
    expect(trip!.meters).toBeGreaterThan(pair!.meters);
  });
});

describe("greatCirclePath", () => {
  it("starts and ends on the two stops", () => {
    const path = greatCirclePath(TOKYO, NEW_YORK, 16);
    expect(path).toHaveLength(17);
    expect(path[0].lat).toBeCloseTo(TOKYO.lat, 4);
    expect(path[0].lon).toBeCloseTo(TOKYO.lon, 4);
    expect(path[path.length - 1].lat).toBeCloseTo(NEW_YORK.lat, 4);
    expect(path[path.length - 1].lon).toBeCloseTo(NEW_YORK.lon, 4);
  });
});

describe("measureFrame", () => {
  it("pulls back far enough to hold both cities", () => {
    const frame = measureFrame([TOKYO, NEW_YORK]);
    expect(frame.distance).toBeGreaterThan(2);
    expect(frame.distance).toBeLessThanOrEqual(3.8);
    expect(measureFrame([TOKYO, NEW_YORK], true).distance).toBeGreaterThan(
      frame.distance
    );
  });

  it("aims a phone view south of the path so the card stays clear", () => {
    const wide = measureFrame([LONDON, NEW_YORK]);
    const phone = measureFrame([LONDON, NEW_YORK], true);
    expect(phone.lat).toBeLessThan(wide.lat);
    expect(phone.lon).toBeCloseTo(wide.lon, 5);
  });
});

describe("parseMeasureQuery", () => {
  it("reads distance from Tokyo to New York", () => {
    expect(parseMeasureQuery("distance from Tokyo to New York")).toEqual({
      from: "Tokyo",
      to: "New York",
    });
  });

  it("reads how far is Paris from Sydney", () => {
    expect(parseMeasureQuery("how far is Paris from Sydney")).toEqual({
      from: "Paris",
      to: "Sydney",
    });
  });

  it("reads flight time questions", () => {
    expect(parseMeasureQuery("how long to fly from Paris to Tokyo?")).toEqual({
      from: "Paris",
      to: "Tokyo",
    });
    expect(parseMeasureQuery("flight time from London to Sydney")).toEqual({
      from: "London",
      to: "Sydney",
    });
  });

  it("leaves ordinary place searches alone", () => {
    expect(parseMeasureQuery("Tokyo")).toBeNull();
    expect(parseMeasureQuery("Paris vs Sydney")).toBeNull();
    expect(parseMeasureQuery("how far is the moon")).toBeNull();
  });

  it("describes the search row in everyday words", () => {
    expect(
      describeMeasureQuery({ from: "Tokyo", to: "New York" }).subtitle
    ).toBe("Measure distance and flight time");
  });
});
