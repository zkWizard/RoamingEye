import { describe, expect, it, vi } from "vitest";
import { MAGNITUDE_SIZE_BUCKETS } from "../lib/earthquakes";
import { EarthquakesOverlay } from "./EarthquakesOverlay";
import type { Earthquake, EarthquakeSourceRecord } from "../lib/earthquakes";
import { reportedDepthBasisNote } from "../lib/seismicFixedDepth";
import { networkGeometryNote } from "../lib/seismicNetworkGeometry";

/**
 * Magnitude still reads as marker size, but the diameter is CSS pixels in a
 * tight band. The old world-unit sizes (0.02 to 0.055) became discs hundreds
 * of pixels across once a search flew close to the ground.
 */
describe("earthquake overlay order", () => {
  it("paints after the true-colour photo so clouds cannot cover the marks", () => {
    const el = () => ({
      className: "",
      hidden: false,
      id: "",
      style: {},
      dataset: {},
      setAttribute() {},
      append() {},
    });
    vi.stubGlobal("document", {
      body: el(),
      createElement: () => el(),
      getElementById: () => null,
    });
    const overlay = new EarthquakesOverlay();
    expect(overlay.object.renderOrder).toBeGreaterThanOrEqual(2);
    vi.unstubAllGlobals();
  });
});

describe("magnitude marker screen size", () => {
  it("draws a larger marker for a larger magnitude", () => {
    const sizes = MAGNITUDE_SIZE_BUCKETS.map((b) => b.size);
    const descendingByMinimum = [...MAGNITUDE_SIZE_BUCKETS]
      .sort((a, b) => b.min - a.min)
      .map((b) => b.size);
    expect(sizes).toEqual(descendingByMinimum);
    expect(new Set(sizes).size).toBe(sizes.length);
  });

  it("keeps every band inside a tidy pin", () => {
    for (const bucket of MAGNITUDE_SIZE_BUCKETS) {
      expect(bucket.size).toBeGreaterThanOrEqual(20);
      expect(bucket.size).toBeLessThanOrEqual(28);
    }
  });
});

/**
 * The marker readout carries at most one location-quality clause. Two of them
 * can apply to the same event — a depth sitting on a conventional default and a
 * station gap past the threshold USGS publishes — and the overlay picks rather
 * than concatenates. These pin that choice, not the wording of either clause,
 * which lives in lib/seismicFixedDepth.test.ts and
 * lib/seismicNetworkGeometry.test.ts.
 */
describe("marker readout location-quality note", () => {
  // Mirrors the expression in EarthquakesOverlay.load's `describe` callback.
  const noteFor = (quake: Earthquake) =>
    networkGeometryNote(quake) ?? reportedDepthBasisNote(quake.depthKm);

  const record = (
    extra: Partial<EarthquakeSourceRecord> = {}
  ): EarthquakeSourceRecord => ({
    id: "us7000test",
    url: null,
    updatedTime: null,
    magnitudeType: "mww",
    reviewStatus: "reviewed",
    horizontalErrorKm: null,
    depthErrorKm: null,
    stationCount: 54,
    azimuthalGapDeg: 94,
    nearestStationDeg: 2.873,
    travelTimeResidualS: 0.8,
    ...extra,
  });

  const quake = (extra: Partial<Earthquake> = {}): Earthquake => ({
    lat: -6.1,
    lon: 154.2,
    depthKm: 47.3,
    magnitude: 5.2,
    magnitudeType: "mww",
    time: Date.UTC(2026, 6, 14, 3, 12, 0),
    place: "63 km SW of Kokopo, Papua New Guinea",
    sourceRecord: record(),
    ...extra,
  });

  it("says nothing for a resolved depth inside the documented gap", () => {
    expect(noteFor(quake())).toBeNull();
  });

  it("qualifies a depth that sits on a conventional default value", () => {
    expect(noteFor(quake({ depthKm: 10 }))).toBe(
      "conventional default depth value; resolution not reported"
    );
  });

  it("qualifies a weakly constrained location that has a free depth", () => {
    const note = noteFor(
      quake({ sourceRecord: record({ azimuthalGapDeg: 286 }) })
    );
    expect(note).toContain("azimuthal station gap 286°");
  });

  it("prefers the station gap over the default depth when both apply", () => {
    // The gap qualifies the whole location solution — place and depth together
    // — so it says strictly more than the default-depth clause does.
    const note = noteFor(
      quake({ depthKm: 10, sourceRecord: record({ azimuthalGapDeg: 286 }) })
    );
    expect(note).toContain("azimuthal station gap 286°");
    expect(note).not.toContain("conventional default depth value");
  });

  it("never trails a second location-quality clause on one readout", () => {
    const both = quake({
      depthKm: 10,
      sourceRecord: record({ azimuthalGapDeg: 286 }),
    });
    // One clause means one separator's worth of content: the readout appends
    // `· ${note}` once, so the note itself must not carry a joined pair.
    expect(noteFor(both)?.includes("·")).toBe(false);
  });
});
