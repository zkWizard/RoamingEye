import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  detectionFields,
  detectionNote,
  firesStatus,
  firesUpdatedAtMs,
  formatAcquired,
  formatAcres,
  formatConfidence,
  formatEpochMs,
  formatHeat,
  perimeterFields,
  perimeterNote,
  stateName,
} from "./format";
import tileFixture from "./fixtures/viirs-sample.mvt.json";
import wfigsFixture from "./fixtures/wfigs-sample.json";
import { parseViirsTile } from "./mvt";
import {
  dedupeDetections,
  limitDetections,
  parseWfigsPerimeters,
  pickFireDay,
  pointInRing,
  rowsFromTileBatches,
} from "./parse";
import { ringsToSegments } from "./render";
import {
  FIRE_DAY_OFFSETS,
  VIIRS_THERMAL_LAYERS,
  fireDaysToTry,
  fireDescribeDomainsUrl,
  parseFireDomainEnd,
  utcDateOffset,
  viirsTileUrl,
  WFIGS_YEAR_TO_DATE_URL,
  wfigsPerimetersUrl,
} from "./sources";
import type { FireDetection } from "./types";

const tileBytes = Uint8Array.from(tileFixture.bytes);

describe("parseViirsTile", () => {
  it("reads the sample thermal-anomaly tile", async () => {
    const detections = await parseViirsTile(tileBytes);
    expect(detections).toHaveLength(2);
    const africa = detections[0]!;
    expect(africa.lat).toBeCloseTo(5.10359, 4);
    expect(africa.lon).toBeCloseTo(18.36847, 4);
    expect(africa.frp).toBe(3);
    expect(africa.confidence).toBe("nominal");
    expect(africa.acquiredDate).toBe("2026-12-01");
    expect(africa.acquiredTime).toBe("12:10");
    expect(africa.satellite).toBe("N21");
    expect(africa.dayNight).toBe("D");
    expect(africa.uid).toBe("20169");
    const california = detections[1]!;
    expect(california.lat).toBeCloseTo(34.05, 4);
    expect(california.lon).toBeCloseTo(-118.25, 4);
    expect(california.confidence).toBe("high");
    expect(california.satellite).toBe("N20");
    expect(detectionFields(africa)).toEqual([
      { label: "Heat", value: "A small hot spot" },
      {
        label: "Seen",
        value: "1 Dec 2026 at 12:10 in the afternoon, world time",
      },
      { label: "How sure", value: "Fairly sure" },
    ]);
    expect(detectionNote(africa)).toBe(
      "Seen in daylight by the NOAA-21 satellite. A hot spot is not always a wildfire."
    );
    expect(detectionNote(california)).toContain("NOAA-20");
    expect(detectionNote(california)).toContain("at night");
  });

  it("inflates a gzip copy of the same tile", async () => {
    const gzipped = gzipSync(Buffer.from(tileBytes));
    const detections = await parseViirsTile(new Uint8Array(gzipped));
    expect(detections).toHaveLength(2);
  });

  it("rejects a tile that is not a vector tile", async () => {
    await expect(
      parseViirsTile(Uint8Array.from([1, 2, 3, 4, 5]))
    ).rejects.toThrow(/fire tile/i);
  });
});

describe("detection lists", () => {
  const hot: FireDetection = {
    id: "a",
    lat: 1,
    lon: 2,
    frp: 4,
    confidence: "low",
    acquiredDate: "2026-12-01",
    acquiredTime: "01:00",
    satellite: "N21",
    dayNight: "N",
    uid: "1",
  };
  const copy: FireDetection = { ...hot, id: "b", frp: 80 };
  const named: FireDetection = {
    ...hot,
    id: "c",
    lat: 3,
    confidence: "high",
    frp: 12,
    uid: "9",
  };

  it("drops a second pixel on the same spot", () => {
    expect(dedupeDetections([hot, copy, named])).toHaveLength(2);
  });

  it("keeps the high confidence pixel when the list is capped", () => {
    const kept = limitDetections([hot, named], 1);
    expect(kept).toHaveLength(1);
    expect(kept[0]?.confidence).toBe("high");
  });

  it("keeps the tiles that loaded when one satellite fails", () => {
    const merged = rowsFromTileBatches([[hot], null, [named]]);
    expect(merged.anyLoaded).toBe(true);
    expect(merged.rows).toEqual([hot, named]);
    expect(rowsFromTileBatches([null, null]).anyLoaded).toBe(false);
  });
});

describe("parseWfigsPerimeters", () => {
  it("reads names, size, and outlines from the sample", () => {
    const perimeters = parseWfigsPerimeters(wfigsFixture);
    expect(perimeters).toHaveLength(2);
    const snyder = perimeters[0]!;
    expect(snyder.name).toBe("Snyder");
    expect(snyder.id).toBe("2026-UTDRD-005113");
    expect(snyder.acres).toBeCloseTo(18123.51, 2);
    expect(snyder.discoveredMs).toBe(1782574200000);
    expect(snyder.containedPct).toBe(40);
    expect(snyder.stateCode).toBe("US-UT");
    expect(snyder.rings[0]).toHaveLength(4);
    expect(pointInRing(-112.35, 37.3, snyder.rings[0]!)).toBe(true);
    expect(pointInRing(-112, 37.3, snyder.rings[0]!)).toBe(false);
    expect(perimeterFields(snyder)).toEqual([
      { label: "Area", value: "About 28 square miles" },
      {
        label: "Seen",
        value: "27 Jun 2026 at 3:30 in the afternoon, world time",
      },
      { label: "How sure", value: "Mapped by fire crews" },
      { label: "Where", value: "Utah" },
    ]);
    expect(perimeterNote(snyder)).toBe(
      "About 40 percent is under control. The outline was drawn by U.S. fire crews."
    );
    const crosswhite = perimeters[1]!;
    expect(crosswhite.name).toBe("Crosswhite");
    expect(crosswhite.acres).toBeNull();
    expect(formatAcres(crosswhite.acres)).toBe("Not reported");
    expect(perimeterNote(crosswhite)).toContain("Fully under control");
    expect(stateName("US-OR")).toBe("Oregon");
  });

  it("rejects a payload that is not a feature collection", () => {
    expect(() => parseWfigsPerimeters(null)).toThrow(/object/);
    expect(() => parseWfigsPerimeters({ error: { code: 400 } })).toThrow(
      /failed/
    );
  });
});

describe("fire wording", () => {
  it("formats clocks, heat, and confidence in plain language", () => {
    expect(formatAcquired("2026-12-01", "0941")).toBe(
      "1 Dec 2026 at 9:41 in the morning, world time"
    );
    expect(formatAcquired("2026-12-01", null)).toBe("1 Dec 2026");
    expect(formatEpochMs(Date.UTC(2026, 5, 27, 15, 30))).toBe(
      "27 Jun 2026 at 3:30 in the afternoon, world time"
    );
    expect(formatHeat(86.4)).toBe("A very large hot spot");
    expect(formatHeat(null)).toBe("Not reported");
    expect(formatConfidence("h")).toBe("Very sure");
    expect(formatConfidence(null)).toBe("Not reported");
  });

  it("uses the newest hot-spot clock, or noon when the day has none", () => {
    expect(
      firesUpdatedAtMs({
        date: "2026-12-02",
        detections: [
          { acquiredDate: "2026-12-02", acquiredTime: "02:10" },
          { acquiredDate: "2026-12-02", acquiredTime: "14:40" },
        ],
      })
    ).toBe(Date.UTC(2026, 11, 2, 14, 40));
    expect(
      firesUpdatedAtMs({
        date: "2026-12-02",
        detections: [{ acquiredDate: "2026-12-02", acquiredTime: null }],
      })
    ).toBe(Date.UTC(2026, 11, 2, 12, 0));
    expect(firesUpdatedAtMs({ date: null, detections: [] })).toBeNull();
  });

  it("describes an empty day and a mixed day", () => {
    expect(
      firesStatus({
        detections: 0,
        perimeters: 0,
        date: "2026-12-01",
        perimetersFailed: false,
      })
    ).toBe("No active fires in the latest pass");
    expect(
      firesStatus({
        detections: 28393,
        perimeters: 52,
        date: "2026-12-01",
        perimetersFailed: false,
      })
    ).toBe("28,393 hot spots on 1 Dec 2026, and 52 US fire outlines");
    expect(
      firesStatus({
        detections: 10,
        perimeters: 0,
        date: "2026-12-01",
        perimetersFailed: true,
      })
    ).toContain("did not load");
  });
});

describe("pickFireDay", () => {
  it("skips a missing today and keeps yesterday's hot spots", () => {
    const yesterday = {
      date: "2026-12-06",
      anyLoaded: true,
      count: 12,
    };
    expect(
      pickFireDay([
        { date: "2026-12-07", anyLoaded: false, count: 0 },
        yesterday,
      ])
    ).toBe(yesterday);
  });

  it("prefers an older day with hot spots over a newer empty day", () => {
    const older = { date: "2026-12-05", anyLoaded: true, count: 4 };
    expect(
      pickFireDay([{ date: "2026-12-06", anyLoaded: true, count: 0 }, older])
    ).toBe(older);
  });

  it("uses a published empty day when nothing else loaded", () => {
    const empty = { date: "2026-12-07", anyLoaded: true, count: 0 };
    expect(
      pickFireDay([empty, { date: "2026-12-06", anyLoaded: false, count: 0 }])
    ).toBe(empty);
  });

  it("returns null when every day failed to load", () => {
    expect(
      pickFireDay([
        { date: "2026-12-07", anyLoaded: false, count: 0 },
        { date: "2026-12-06", anyLoaded: false, count: 0 },
      ])
    ).toBeNull();
  });
});

describe("fire source addresses", () => {
  it("uses the VIIRS All layer ids from GIBS capabilities", () => {
    expect(VIIRS_THERMAL_LAYERS).toEqual([
      "VIIRS_NOAA20_Thermal_Anomalies_375m_All",
      "VIIRS_NOAA21_Thermal_Anomalies_375m_All",
    ]);
    expect(VIIRS_THERMAL_LAYERS.join(" ")).not.toContain("VIIRS_SNPP_");
    const url = viirsTileUrl(VIIRS_THERMAL_LAYERS[1], "2026-12-01", 1);
    expect(url).toBe(
      "https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/" +
        "VIIRS_NOAA21_Thermal_Anomalies_375m_All/default/2026-12-01/500m/0/0/1.mvt"
    );
  });

  it("asks WFIGS for current wildfire perimeters", () => {
    const url = wfigsPerimetersUrl(0);
    expect(url).toContain("WFIGS_Interagency_Perimeters_Current");
    expect(url).toContain("Wildfire+Daily+Fire+Perimeter");
    expect(url).toContain("f=geojson");
    expect(wfigsPerimetersUrl(0, WFIGS_YEAR_TO_DATE_URL)).toContain(
      "WFIGS_Interagency_Perimeters_YearToDate"
    );
  });

  it("starts at yesterday when the published day is unknown", () => {
    expect(FIRE_DAY_OFFSETS[0]).toBe(-1);
    expect(FIRE_DAY_OFFSETS).toContain(-2);
    expect(FIRE_DAY_OFFSETS.length).toBeGreaterThan(1);
    const now = Date.UTC(2026, 11, 25, 12, 0);
    expect(fireDaysToTry(null, now)).toEqual([
      "2026-12-24",
      "2026-12-23",
      "2026-12-22",
      "2026-12-21",
    ]);
  });

  it("starts at the published day and walks back from there", () => {
    const now = Date.UTC(2026, 11, 25, 12, 0);
    expect(fireDaysToTry("2026-12-25", now)[0]).toBe("2026-12-25");
    expect(fireDaysToTry("2026-12-24", now)).toEqual([
      "2026-12-24",
      "2026-12-23",
      "2026-12-22",
      "2026-12-21",
    ]);
    expect(fireDaysToTry("2026-12-26", now)[0]).toBe("2026-12-24");
  });

  it("reads the newest fire day from DescribeDomains", () => {
    const xml =
      "<Domains><DimensionDomain><Domain>2026-12-11/2026-12-25/P1D</Domain>" +
      "</DimensionDomain></Domains>";
    expect(parseFireDomainEnd(xml)).toBe("2026-12-25");
    expect(parseFireDomainEnd("<Domains></Domains>")).toBeNull();
    const url = fireDescribeDomainsUrl(
      VIIRS_THERMAL_LAYERS[0],
      Date.UTC(2026, 11, 25, 12, 0)
    );
    expect(url).toContain("REQUEST=DescribeDomains");
    expect(url).toContain("LAYER=VIIRS_NOAA20_Thermal_Anomalies_375m_All");
    expect(url).toContain("TILEMATRIXSET=500m");
    expect(url).toContain("TIME=2026-12-11/2026-12-26");
    expect(url).not.toContain("%2F");
  });

  it("names UTC days without shifting them into local time", () => {
    const now = Date.UTC(2026, 11, 1, 3, 0);
    expect(utcDateOffset(0, now)).toBe("2026-12-01");
    expect(utcDateOffset(-1, now)).toBe("2026-11-30");
  });
});

describe("ringsToSegments", () => {
  it("closes a four-corner outline", () => {
    const segments = ringsToSegments(
      [
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
      ],
      1
    );
    expect(segments.length).toBe(24);
  });
});
