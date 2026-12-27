import { describe, expect, it } from "vitest";
import {
  activeVolcanoes,
  parseEonetVolcanoes,
  splitVolcanoTitle,
} from "./volcanoes";

const NOW = Date.parse("2026-12-27T12:00:00Z");

describe("happening now volcano parsing", () => {
  it("splits an EONET title into a name and a country", () => {
    expect(splitVolcanoTitle("Karangtang Volcano, Indonesia")).toEqual({
      name: "Karangtang",
      place: "Indonesia",
    });
    expect(splitVolcanoTitle("Etna")).toEqual({ name: "Etna", place: "" });
  });

  it("reads the latest point from an open volcano event", () => {
    const seeds = parseEonetVolcanoes({
      events: [
        {
          id: "EONET_27010",
          title: "Karangtang Volcano, Indonesia",
          geometry: [
            {
              date: "2026-12-01T00:00:00Z",
              type: "Point",
              coordinates: [125.4, 2.7],
            },
            {
              date: "2026-12-08T00:00:00Z",
              type: "Point",
              coordinates: [125.407, 2.781],
            },
          ],
        },
        {
          id: "bad",
          title: "Missing point",
          geometry: [],
        },
      ],
    });
    expect(seeds).toHaveLength(1);
    expect(seeds[0]).toMatchObject({
      id: "EONET_27010",
      name: "Karangtang",
      place: "Indonesia",
      lat: 2.781,
      lon: 125.407,
    });
    expect(seeds[0]?.time).toBe(Date.parse("2026-12-08T00:00:00Z"));
  });

  it("keeps recent activity and drops older open events", () => {
    const recent = {
      id: "new",
      name: "Karangtang",
      place: "Indonesia",
      lat: 2.8,
      lon: 125.4,
      time: NOW - 10 * 24 * 60 * 60_000,
    };
    const old = {
      ...recent,
      id: "old",
      name: "Mayon",
      time: NOW - 80 * 24 * 60 * 60_000,
    };
    expect(activeVolcanoes([old, recent], NOW).map((row) => row.id)).toEqual([
      "new",
    ]);
    expect(activeVolcanoes([old], NOW)).toEqual([]);
  });
});
