import { describe, expect, it } from "vitest";
import {
  distinctStormNames,
  parseEpoch,
  parseOpenMeteoTime,
  quakeDetail,
  readArcGisCount,
  readArcGisEdit,
  readIsoField,
  readLayerTime,
  readNewestEpoch,
  readUsgsHour,
  stormDetail,
} from "./parse";

describe("feed parsers", () => {
  it("reads the USGS hour summary clock and count", () => {
    expect(
      readUsgsHour({
        metadata: { generated: 1_700_000_000_000, count: 0 },
      })
    ).toEqual({ generatedMs: 1_700_000_000_000, count: 0 });
    expect(readUsgsHour({ metadata: { generated: "now" } })).toBeNull();
    expect(quakeDetail(0)).toMatch(/normal quiet hour/);
    expect(quakeDetail(2)).toMatch(/2 quakes of 4.5/);
  });

  it("treats a bare Open-Meteo time as UTC", () => {
    expect(parseOpenMeteoTime("2026-12-02T08:30")).toBe(
      Date.parse("2026-12-02T08:30:00Z")
    );
    expect(parseOpenMeteoTime("2026-12-02T08:30:00Z")).toBe(
      Date.parse("2026-12-02T08:30:00Z")
    );
  });

  it("keeps the newest CelesTrak epoch and trims long fractions", () => {
    const newest = readNewestEpoch([
      { EPOCH: "2026-11-29T14:30:28.356768" },
      { EPOCH: "2026-12-01T21:49:48.182880" },
    ]);
    expect(newest).toBe(parseEpoch("2026-12-01T21:49:48.182880"));
    expect(parseEpoch("2026-12-01T21:49:48.182880")).toBe(
      Date.parse("2026-12-01T21:49:48.182Z")
    );
    expect(readNewestEpoch([])).toBeNull();
  });

  it("reads site snapshot clocks and ArcGIS edit times", () => {
    expect(
      readIsoField({ generated: "2026-11-30T03:31:47.802Z" }, "generated")
    ).toBe(Date.parse("2026-11-30T03:31:47.802Z"));
    expect(readIsoField({ time: "2026-11-22T06:15:00Z" }, "time")).toBe(
      Date.parse("2026-11-22T06:15:00Z")
    );
    expect(readArcGisEdit({ editingInfo: { dataLastEditDate: 50 } })).toBe(50);
    expect(readArcGisEdit({ error: { code: 400 } })).toBeNull();
    expect(readArcGisCount({ count: 0 })).toBe(0);
    expect(stormDetail(0)).toBe("No active storms.");
    expect(stormDetail(3)).toBe("3 storms on the map.");
    const tracks = {
      features: [
        { attributes: { STORMNAME: "Seven" } },
        { attributes: { STORMNAME: "Seven" } },
        { attributes: { STORMNAME: "Bertrand" } },
        { attributes: { STORMNAME: "Kaani" } },
      ],
    };
    expect(distinctStormNames(tracks)).toEqual(["SEVEN", "BERTRAND", "KAANI"]);
    expect(distinctStormNames({ count: 5 })).toBeNull();
    expect(distinctStormNames({ features: [] })).toEqual([]);
  });

  it("prefers the GIBS actual layer time", () => {
    expect(readLayerTime("2026-12-01T00:00:00Z", "2026-12-02")).toBe(
      Date.parse("2026-12-01T00:00:00Z")
    );
    expect(readLayerTime(null, "2026-12-02")).toBe(
      Date.parse("2026-12-02T00:00:00Z")
    );
  });
});
