import { describe, expect, it } from "vitest";
import {
  LAST_GOOD_FEEDS,
  lastGoodStatus,
  memoryLastGoodStore,
  resetLastGoodForTests,
} from "../../lib/lastGood";
import { distinctStormNames } from "../feedHealth/parse";
import {
  cyclonesFromArcGis,
  loadCycloneBundle,
  nhcArcGisQuery,
} from "./fallback";

const POSITIONS = {
  features: [
    {
      properties: {
        STORMNAME: "PAT",
        LAT: 20,
        LON: -60,
        TAU: 0,
        STORMTYPE: "TS",
        MAXWIND: 50,
        BASIN: "AL",
        STORMNUM: "01",
      },
      geometry: { type: "Point", coordinates: [-60, 20] },
    },
  ],
};

const EMPTY = { features: [] };

describe("NHC ArcGIS fallback", () => {
  it("builds the three layer queries", () => {
    expect(nhcArcGisQuery(0)).toContain(
      "Active_Hurricanes_v1/FeatureServer/0/query"
    );
    expect(nhcArcGisQuery(2)).toContain("/2/query");
    expect(nhcArcGisQuery(4)).toContain("f=geojson");
  });

  it("builds a storm from the current forecast position", () => {
    const bundle = cyclonesFromArcGis({
      positions: POSITIONS,
      tracks: EMPTY,
      cones: EMPTY,
      generated: "2026-12-02T12:00:00Z",
    });
    expect(bundle.storms).toHaveLength(1);
    expect(bundle.storms[0]).toMatchObject({
      name: "PAT",
      lat: 20,
      lon: -60,
      classification: "TS",
      intensityKnots: 50,
    });
  });

  it("treats an error object as a failed query", () => {
    expect(() =>
      cyclonesFromArcGis({
        positions: { error: { code: 400 } },
        tracks: EMPTY,
        cones: EMPTY,
        generated: "2026-12-02T12:00:00Z",
      })
    ).toThrow(/failed/i);
  });

  it("uses ArcGIS when the snapshot fails, then the stored bundle", async () => {
    resetLastGoodForTests();
    const store = memoryLastGoodStore();
    let arcgisUp = true;
    const fetchJson = async (url: string) => {
      if (url.includes("cyclones.json")) throw new Error("snapshot down");
      if (!arcgisUp) return { error: { code: 500 } };
      if (url.includes("/0/query")) return POSITIONS;
      if (url.includes("/2?f=json")) {
        return { editingInfo: { dataLastEditDate: 40 } };
      }
      return EMPTY;
    };
    const live = await loadCycloneBundle("/data/cyclones.json", {
      fetchJson,
      store,
      now: () => 40,
    });
    expect(live.storms[0]?.name).toBe("PAT");
    expect(live.generated).toBe(new Date(40).toISOString());
    expect(lastGoodStatus(LAST_GOOD_FEEDS.cyclones)?.delayed).toBe(false);

    arcgisUp = false;
    const cached = await loadCycloneBundle("/data/cyclones.json", {
      fetchJson,
      store,
      now: () => 80,
    });
    expect(cached.storms[0]?.name).toBe("PAT");
    expect(lastGoodStatus(LAST_GOOD_FEEDS.cyclones)).toMatchObject({
      savedAt: 40,
      delayed: true,
    });
  });

  it("ignores a stale empty snapshot when the live map has storms", async () => {
    const edit = Date.parse("2026-12-11T20:27:26.467Z");
    const tracks = {
      features: [
        {
          properties: { STORMNAME: "Seven" },
          geometry: {
            type: "LineString",
            coordinates: [
              [-171, -7],
              [-170, -8],
            ],
          },
        },
        {
          properties: { STORMNAME: "Seven" },
          geometry: {
            type: "LineString",
            coordinates: [
              [-171, -7],
              [-169, -9],
            ],
          },
        },
        {
          properties: { STORMNAME: "Bertrand" },
          geometry: {
            type: "LineString",
            coordinates: [
              [70, -15],
              [72, -16],
            ],
          },
        },
      ],
    };
    const positions = {
      features: [
        {
          properties: {
            STORMNAME: "Seven",
            LAT: -7.7,
            LON: -171.1,
            TAU: 0,
            STORMTYPE: "TS",
            BASIN: "SH",
            STORMNUM: "7",
          },
          geometry: { type: "Point", coordinates: [-171.1, -7.7] },
        },
        {
          properties: {
            STORMNAME: "Bertrand",
            LAT: -15,
            LON: 70,
            TAU: 0,
            STORMTYPE: "TS",
            BASIN: "SH",
            STORMNUM: "5",
          },
          geometry: { type: "Point", coordinates: [70, -15] },
        },
      ],
    };
    let sawSnapshot = false;
    const fetchJson = async (url: string) => {
      if (url.includes("cyclones.json")) {
        sawSnapshot = true;
        return {
          generated: "2026-11-30T03:31:47.802Z",
          source: "nhc",
          storms: [],
        };
      }
      if (url.includes("/2?f=json")) {
        return { editingInfo: { dataLastEditDate: edit } };
      }
      if (url.includes("/0/query")) return positions;
      if (url.includes("/2/query")) return tracks;
      return EMPTY;
    };
    const bundle = await loadCycloneBundle("/data/cyclones.json", {
      fetchJson,
      now: () => Date.parse("2026-12-11T23:36:00Z"),
    });
    expect(sawSnapshot).toBe(false);
    expect(bundle.generated).toBe(new Date(edit).toISOString());
    expect(bundle.storms.map((storm) => storm.name).sort()).toEqual([
      "Bertrand",
      "Seven",
    ]);
    expect(distinctStormNames(tracks)).toHaveLength(bundle.storms.length);
  });
});
