import { describe, expect, it } from "vitest";
import {
  altitudeUpKm,
  isStationNorad,
  readStationNumbers,
  speedKmh,
  stationCardTitle,
  stationSpeech,
  stationSpeechShort,
} from "./stationSpeech";

const FIELDS = [
  { label: "NORAD", value: "25544" },
  { label: "Altitude", value: "422 km" },
  { label: "Speed", value: "7.66 km/s" },
  { label: "Type", value: "Space stations" },
];

describe("station card speech", () => {
  it("speaks in kilometres and leaves the catalog number out", () => {
    expect(isStationNorad(25544)).toBe(true);
    expect(isStationNorad(25545)).toBe(false);
    expect(altitudeUpKm(422)).toBe(420);
    expect(altitudeUpKm(414)).toBe(410);
    expect(speedKmh(7.66)).toBe(27600);
    expect(speedKmh(7.67)).toBe(27600);
    const line = stationSpeech({
      altKm: 422,
      speedKmS: 7.66,
      place: "the Indian Ocean",
    });
    expect(line).toBe(
      "420 km up, moving at 27,600 km/h, over the Indian Ocean"
    );
    expect(line).not.toMatch(/NORAD|25544|km\/s/);
    expect(stationCardTitle(false)).toBe("International Space Station");
    expect(stationCardTitle(true)).toBe("ISS");
    expect(
      stationSpeech({
        altKm: 414,
        speedKmS: 7.67,
        place: "Pacific Ocean",
      })
    ).toBe("410 km up, moving at 27,600 km/h, over the Pacific Ocean");
    expect(
      stationSpeech({ altKm: 420, speedKmS: 7.66, place: "Mongolia" })
    ).toBe("420 km up, moving at 27,600 km/h, over Mongolia");
  });

  it("keeps the phone line to height and speed", () => {
    expect(stationSpeechShort({ altKm: 418, speedKmS: 7.67 })).toBe(
      "420 km up · 27,600 km/h"
    );
    expect(stationSpeech({ altKm: 422, speedKmS: 7.66, place: null })).toBe(
      "420 km up, moving at 27,600 km/h"
    );
  });

  it("reads the station fields and ignores another satellite", () => {
    expect(readStationNumbers(FIELDS)).toEqual({
      altKm: 422,
      speedKmS: 7.66,
    });
    expect(
      readStationNumbers([
        { label: "NORAD", value: "40000" },
        { label: "Altitude", value: "700 km" },
        { label: "Speed", value: "7.5 km/s" },
      ])
    ).toBeNull();
  });
});
