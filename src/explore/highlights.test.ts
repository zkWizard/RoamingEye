import { describe, expect, it } from "vitest";
import { cameraDistanceForSpan } from "./frame";
import { buildHighlights } from "./highlights";

const base = {
  place: "Australia",
  onLand: true,
  lat: -25,
  lon: 135,
};

describe("buildHighlights", () => {
  it("orders a storm, fires, the station, then sunrise", () => {
    const chips = buildHighlights({
      sunrise: { place: "Europe", lat: 48, lon: 10 },
      station: { place: "Brazil", onLand: true, lat: -10, lon: -50 },
      fire: { ...base, name: null },
      storm: {
        place: "Philippines",
        onLand: true,
        lat: 12,
        lon: 125,
        name: "KRISTINE",
        kind: "Typhoon",
      },
    });
    expect(chips.map((chip) => chip.id)).toEqual([
      "storm",
      "fire",
      "station",
      "sunrise",
    ]);
    expect(chips[0]?.title).toBe("A storm is spinning near the Philippines");
    expect(chips[0]?.overlayId).toBe("cyclones");
    expect(chips[1]?.overlayId).toBe("fires");
    expect(chips[2]?.overlayId).toBe("sat-stations");
    expect(chips[3]?.overlayId).toBeNull();
    expect(chips[0]?.distance).toBe(cameraDistanceForSpan(28));
    expect(chips[1]?.distance).toBe(cameraDistanceForSpan(20));
    expect(chips[3]?.distance).toBe(cameraDistanceForSpan(30));
    expect(chips.map((chip) => chip.title).join(" ")).not.toMatch(/\u2014/);
  });

  it("shortens the fire chip on a phone", () => {
    const chips = buildHighlights({
      fire: { ...base, name: null },
      sunrise: { place: "Europe", lat: 48, lon: 10 },
      phone: true,
    });
    expect(chips[0]?.title).toBe("Fires in Australia");
    expect(chips[1]?.title).toBe("Sunrise now");
  });

  it("drops a fire that is not on land and still offers sunrise", () => {
    const chips = buildHighlights({
      fire: { ...base, onLand: false, name: null },
      sunrise: { place: "the Pacific", lat: 0, lon: 180 },
    });
    expect(chips.map((chip) => chip.id)).toEqual(["sunrise"]);
  });

  it("stays empty when nothing has a place", () => {
    expect(buildHighlights({})).toEqual([]);
  });
});
