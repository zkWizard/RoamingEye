import { afterEach, describe, it, expect, vi } from "vitest";
import { fetchBlob } from "./net";

vi.mock("./net", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./net")>();
  return { ...actual, fetchBlob: vi.fn() };
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.mocked(fetchBlob).mockReset();
});
import {
  latLonToPixel,
  hexToRgb,
  buildColormapLut,
  invertColormap,
  invertColormapEntries,
  medianValid,
  weightedMeanValid,
  weightedValidFraction,
  areaWeight,
  gridPoints,
  dragBounds,
  boundsUsable,
  crossesAntimeridian,
  normalizeLon,
  regionGridDimensions,
  regionGridSize,
  monthlyClimatology,
  anomalySeries,
  seriesStats,
  scaleValue,
  formatProbeValue,
  buildProbeCsv,
  probePlotRange,
  quantizationStep,
  csvDecimals,
  uncertaintyText,
  PROBE_SCALES,
} from "./probe";
import { LEGENDS, type GradientLegendSpec } from "./legend";
import { LAYERS } from "./timeline";
import { decodeViewState, encodeViewState } from "./viewState";
import { historyRegionImageSize } from "./historyPace";
import {
  latLonToRegionPixel,
  pointProbePixels,
  ProbeSampler,
  readSourcePixels,
} from "../probe/ProbeSampler";

describe("latLonToPixel", () => {
  it("maps the equirectangular corners and center", () => {
    // Center of the map: lat 0, lon 0.
    expect(latLonToPixel(0, 0, 1024, 512)).toEqual({ x: 512, y: 256 });
    // Extremes clamp one pixel in so a 3×3 neighborhood always fits.
    expect(latLonToPixel(90, -180, 1024, 512)).toEqual({ x: 1, y: 1 });
    expect(latLonToPixel(-90, 180, 1024, 512)).toEqual({ x: 1022, y: 510 });
  });

  it("puts the northern hemisphere in the top half", () => {
    const { y } = latLonToPixel(45, 0, 1024, 512);
    expect(y).toBeLessThan(256);
  });
});

describe("latLonToRegionPixel", () => {
  it("maps ordinary regional bounds without changing existing longitude behavior", () => {
    expect(
      latLonToRegionPixel(
        0,
        -3,
        { south: -1, north: 1, west: -4, east: -2 },
        400,
        200
      )
    ).toEqual({ x: 200, y: 100 });
  });

  it("maps antimeridian regional pixels in one continuous short-arc frame", () => {
    const bounds = { south: -1, north: 1, west: 179, east: 181 };
    expect(latLonToRegionPixel(0, 179.25, bounds, 400, 200)).toEqual({
      x: 50,
      y: 100,
    });
    expect(latLonToRegionPixel(0, -179.25, bounds, 400, 200)).toEqual({
      x: 350,
      y: 100,
    });
    expect(latLonToRegionPixel(0, 180.25, bounds, 400, 200)).toEqual({
      x: 250,
      y: 100,
    });
  });

  it("preserves the outermost pixels of a regional image", () => {
    const bounds = { south: -10, north: 10, west: 20, east: 40 };
    expect(latLonToRegionPixel(10, 20, bounds, 400, 200)).toEqual({
      x: 0,
      y: 0,
    });
    expect(latLonToRegionPixel(-10, 40, bounds, 400, 200)).toEqual({
      x: 399,
      y: 199,
    });
  });

  it("maps both cells of a two-pixel antimeridian region without collapsing them", () => {
    const bounds = { south: -1, north: 1, west: 179, east: 181 };
    expect(latLonToRegionPixel(0, 179.5, bounds, 2, 1)).toEqual({
      x: 0,
      y: 0,
    });
    expect(latLonToRegionPixel(0, -179.5, bounds, 2, 1)).toEqual({
      x: 1,
      y: 0,
    });
  });
});

describe("pointProbePixels", () => {
  it("wraps the 3×3 point neighbourhood across the antimeridian", () => {
    const pixels = pointProbePixels(0, -180, 8, 4);

    expect(pixels).toHaveLength(9);
    expect(new Set(pixels.map((pixel) => pixel.x))).toEqual(new Set([7, 0, 1]));
    expect(pixels.every(({ x, y }) => x >= 0 && x < 8 && y >= 0 && y < 4)).toBe(
      true
    );
  });

  it("clamps and deduplicates the neighbourhood at each pole", () => {
    for (const lat of [-90, 90]) {
      const pixels = pointProbePixels(lat, 45, 8, 4);
      expect(pixels).toHaveLength(6);
      expect(new Set(pixels.map((pixel) => pixel.y)).size).toBe(2);
      expect(
        pixels.every(({ x, y }) => x >= 0 && x < 8 && y >= 0 && y < 4)
      ).toBe(true);
    }
  });
});

describe("probe source pixel reads", () => {
  it("closes decoded imagery when a canvas read fails", () => {
    const close = vi.fn();
    const ctx = {
      clearRect: vi.fn(),
      drawImage: vi.fn(() => {
        throw new Error("canvas context lost");
      }),
      getImageData: vi.fn(),
    } as unknown as CanvasRenderingContext2D;

    expect(() =>
      readSourcePixels(
        { image: {} as CanvasImageSource, close },
        [{ x: 4, y: 7, weight: 1 }],
        ctx
      )
    ).toThrow("canvas context lost");
    expect(close).toHaveBeenCalledOnce();
    expect(ctx.getImageData).not.toHaveBeenCalled();
  });
});

describe("boundary probe sampling", () => {
  const square = {
    type: "Polygon",
    coordinates: [
      [
        [0, 0],
        [10, 0],
        [10, 10],
        [0, 10],
        [0, 0],
      ],
    ],
  };

  it("reports its masked-grid and source-pixel sampling provenance", async () => {
    // An empty month list exercises plan construction without creating a
    // browser canvas or fetching imagery.
    const result = await new ProbeSampler({
      width: 1024,
      height: 512,
    }).sampleGeometry(LAYERS.ndvi, [], square, { lat: 5, lon: 5 });
    expect(result.geometrySampling).toEqual({
      gridSize: 28,
      candidatePointCount: 784,
      interiorPointCount: 784,
      polygonComponentCount: 1,
      sampledComponentCount: 1,
      retainedPointCount: 784,
      sourcePixelCount: 784,
      pointLimitApplied: false,
    });
  });

  it("refuses an outside fallback when bounded refinement finds no interior cell", async () => {
    const unresolved = {
      type: "MultiPolygon",
      coordinates: [
        [
          [
            [0, 0],
            [0.001, 0],
            [0.001, 0.001],
            [0, 0.001],
            [0, 0],
          ],
        ],
        [
          [
            [9.999, 9.999],
            [10, 9.999],
            [10, 10],
            [9.999, 10],
            [9.999, 9.999],
          ],
        ],
      ],
    };
    await expect(
      new ProbeSampler().sampleGeometry(LAYERS.ndvi, [], unresolved, {
        lat: 5,
        lon: 5,
      })
    ).rejects.toThrow("no interior cells at bounded sampling resolution");
  });
});

describe("regional imagery resource cleanup", () => {
  it("closes a decoded antimeridian segment when its peer fails", async () => {
    vi.mocked(fetchBlob).mockResolvedValue(new Blob(["image"]));
    const close = vi.fn();
    vi.stubGlobal(
      "createImageBitmap",
      vi
        .fn()
        .mockResolvedValueOnce({ close })
        .mockRejectedValueOnce(new Error("decode failed"))
    );
    const sampler = new ProbeSampler({ width: 400, height: 200 });
    const loadRegionSource = (
      sampler as unknown as {
        loadRegionSource: (
          layer: (typeof LAYERS)["ndvi"],
          month: { year: number; month: number },
          bounds: { south: number; west: number; north: number; east: number }
        ) => Promise<unknown>;
      }
    ).loadRegionSource.bind(sampler);

    await expect(
      loadRegionSource(
        LAYERS.ndvi,
        { year: 2024, month: 7 },
        { south: -2, west: 179, north: 2, east: 181 }
      )
    ).rejects.toThrow("decode failed");
    expect(close).toHaveBeenCalledOnce();
  });
});

describe("drawn-region probe sampling", () => {
  it("reports the adaptive grid on a small picture of the box", async () => {
    const bounds = { south: 0, north: 1, west: 0, east: 1 };
    const result = await new ProbeSampler({
      width: 8,
      height: 4,
    }).sampleRegion(LAYERS.ndvi, [], bounds);

    const grid = regionGridDimensions(bounds);
    const image = historyRegionImageSize(grid.latitude, grid.longitude);
    expect(result.sourceImageDimensions).toEqual(image);
    expect(image.width).toBeLessThanOrEqual(64);
    expect(result.regionSampling).toEqual({
      latitudeGridSize: grid.latitude,
      longitudeGridSize: grid.longitude,
      candidatePointCount: grid.latitude * grid.longitude,
      sourcePixelCount: grid.latitude * grid.longitude,
    });
  });
});

describe("hexToRgb", () => {
  it("parses channels", () => {
    expect(hexToRgb("#ff0000")).toEqual({ r: 255, g: 0, b: 0 });
    expect(hexToRgb("#a97c50")).toEqual({ r: 169, g: 124, b: 80 });
  });
});

describe("buildColormapLut / invertColormap", () => {
  const ndvi = LEGENDS.ndvi as GradientLegendSpec;
  const lut = buildColormapLut(ndvi.stops);

  it("endpoints match the first and last stops", () => {
    expect(lut[0]).toEqual(hexToRgb(ndvi.stops[0].color));
    expect(lut[lut.length - 1]).toEqual(hexToRgb(ndvi.stops.at(-1)!.color));
  });

  it("round-trips: the LUT color at t inverts back to ≈t", () => {
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const rgb = lut[Math.round(t * (lut.length - 1))];
      const inverted = invertColormap(rgb, lut);
      expect(inverted).not.toBeNull();
      expect(Math.abs(inverted! - t)).toBeLessThan(0.05);
    }
  });

  it("tolerates JPEG-scale noise", () => {
    const rgb = lut[128];
    const noisy = { r: rgb.r + 8, g: rgb.g - 6, b: rgb.b + 9 };
    expect(invertColormap(noisy, lut)).not.toBeNull();
  });

  it("returns null for colors far off the gradient (no-data)", () => {
    expect(invertColormap({ r: 0, g: 0, b: 0 }, lut)).toBeNull(); // ocean/space
    expect(invertColormap({ r: 78, g: 161, b: 255 }, lut)).toBeNull(); // UI blue
  });
});

describe("invertColormapEntries", () => {
  it("returns the physical ramp value while tolerating JPEG colour noise", () => {
    const entries = [
      { rgb: { r: 213, g: 62, b: 79 }, value: 0.000005 },
      { rgb: { r: 217, g: 68, b: 77 }, value: 0.000015 },
    ];
    expect(invertColormapEntries({ r: 214, g: 61, b: 81 }, entries)).toBe(
      0.000005
    );
    expect(invertColormapEntries({ r: 0, g: 0, b: 0 }, entries)).toBeNull();
  });
});

describe("medianValid", () => {
  it("takes the median of valid samples", () => {
    expect(medianValid([0.1, 0.2, 0.3, 0.4, 0.5, null, null, null, null])).toBe(
      0.3
    );
  });

  it("averages the middle pair for even counts", () => {
    expect(
      medianValid([0.2, 0.4, 0.1, 0.3, 0.5, 0.6, null, null, null], 5)
    ).toBe(0.35);
  });

  it("returns null when a majority of the neighborhood is no-data", () => {
    expect(
      medianValid([0.5, 0.5, null, null, null, null, null, null, null])
    ).toBeNull();
  });
});

describe("weightedMeanValid", () => {
  const ones = (n: number): number[] => new Array<number>(n).fill(1);

  it("averages the valid samples (uniform weights = plain mean)", () => {
    expect(weightedMeanValid([0.2, 0.4, null, 0.6], ones(4))).toBeCloseTo(0.4);
  });

  it("weights samples by their area share", () => {
    // A value of 1 at the equator (weight cos 0° = 1) and 0 at 60°N
    // (weight cos 60° = 0.5): the weighted mean is 1·1/(1+0.5) = 2/3 —
    // not the unweighted 0.5.
    expect(
      weightedMeanValid([1, 0], [areaWeight(0), areaWeight(60)])
    ).toBeCloseTo(2 / 3);
  });

  it("is invariant under weighting when all values are equal", () => {
    expect(weightedMeanValid([0.3, 0.3, 0.3], [1, 0.5, 0.25])).toBeCloseTo(0.3);
  });

  it("matches the unweighted mean for an equator-symmetric grid", () => {
    // Mirrored latitudes carry mirrored (equal) weights, so a +φ/−φ pair
    // averages exactly as it would unweighted.
    const w = [areaWeight(45), areaWeight(-45)];
    expect(weightedMeanValid([0.2, 0.8], w)).toBeCloseTo(0.5);
  });

  it("gates on the valid *area* fraction, not the sample count", () => {
    // Three of four samples valid — but they're tiny polar slivers holding
    // 13% of the box's area. Count-based gating would pass this; area-based
    // gating correctly refuses to call it a region mean.
    expect(
      weightedMeanValid([null, 0.5, 0.5, 0.5], [1.0, 0.05, 0.05, 0.05])
    ).toBeNull();
    // 2 of 8 equal-weight cells = exactly 25% — coastal box still counts.
    expect(
      weightedMeanValid([0.5, 0.7, null, null, null, null, null, null], ones(8))
    ).toBeCloseTo(0.6);
  });

  it("returns null for an empty grid", () => {
    expect(weightedMeanValid([], [])).toBeNull();
  });
});

describe("weightedValidFraction", () => {
  it("reports the area-weighted share of samples containing data", () => {
    expect(weightedValidFraction([0.2, null, 0.8], [1, 2, 1])).toBe(0.5);
    expect(weightedValidFraction([], [])).toBe(0);
  });

  it("is stable when equivalent geographic samples are enumerated differently", () => {
    const values = [null, null, 1, null, null, null, 1, 1];
    const weights = [1e12, 1e11, 1e4, 1e17, 1e17, 1e2, 1e5, 1e2];
    const reversedValues = [...values].reverse();
    const reversedWeights = [...weights].reverse();

    expect(weightedValidFraction(values, weights)).toBe(
      weightedValidFraction(reversedValues, reversedWeights)
    );
  });
});

describe("gridPoints", () => {
  const bounds = { south: 0, north: 4, west: 10, east: 14 };

  it("lays out n×n cell centers strictly inside the box", () => {
    const points = gridPoints(bounds, 4);
    expect(points).toHaveLength(16);
    for (const p of points) {
      expect(p.lat).toBeGreaterThan(bounds.south);
      expect(p.lat).toBeLessThan(bounds.north);
      expect(p.lon).toBeGreaterThan(bounds.west);
      expect(p.lon).toBeLessThan(bounds.east);
    }
    // First cell center sits half a cell in from the corner.
    expect(points[0]).toEqual({ lat: 0.5, lon: 10.5 });
  });

  it("normalizes longitudes for a box crossing the antimeridian", () => {
    // A 4°-wide Fiji box in continuous longitudes: 178 → 182.
    const seam = { south: -18, north: -14, west: 178, east: 182 };
    const points = gridPoints(seam, 4);
    expect(points).toHaveLength(16);
    const lons = [...new Set(points.map((p) => p.lon))].sort((a, b) => a - b);
    // Cell centers 178.5, 179.5, 180.5→-179.5, 181.5→-178.5 — both sides of
    // the seam, all in [-180, 180), and symmetric with the equivalent box at
    // Greenwich (the pixel math sees ordinary longitudes).
    expect(lons).toEqual([-179.5, -178.5, 178.5, 179.5]);
    const greenwich = gridPoints({ ...seam, west: -2, east: 2 }, 4);
    expect(greenwich.map((p) => p.lat)).toEqual(points.map((p) => p.lat));
  });

  it("supports independent latitude and longitude coverage", () => {
    const points = gridPoints(bounds, 2, 4);
    expect(points).toHaveLength(8);
    expect([...new Set(points.map((p) => p.lat))]).toEqual([1, 3]);
    expect([...new Set(points.map((p) => p.lon))]).toEqual([
      10.5, 11.5, 12.5, 13.5,
    ]);
  });
});

describe("climatology & anomalies", () => {
  // Two years of a two-season cycle: Jan low, Jul high — with a drought Jul.
  const months = [
    { year: 2020, month: 1 },
    { year: 2020, month: 7 },
    { year: 2021, month: 1 },
    { year: 2021, month: 7 },
  ];
  const values = [0.2, 0.8, 0.2, 0.4]; // 2021 Jul is anomalously low

  it("computes the per-calendar-month mean", () => {
    const clim = monthlyClimatology(months, values);
    expect(clim[0]).toBeCloseTo(0.2); // January
    expect(clim[6]).toBeCloseTo(0.6); // July: (0.8 + 0.4) / 2
    expect(clim[3]).toBeNull(); // no April data
  });

  it("subtracts the seasonal cycle, exposing the anomaly", () => {
    const anomalies = anomalySeries(months, values);
    expect(anomalies[0]).toBeCloseTo(0); // ordinary January
    expect(anomalies[1]).toBeCloseTo(0.2); // good July
    expect(anomalies[3]).toBeCloseTo(-0.2); // drought July
  });

  it("propagates nulls through the anomaly series", () => {
    const anomalies = anomalySeries(months, [0.2, null, 0.2, 0.4]);
    expect(anomalies[1]).toBeNull();
  });
});

describe("seriesStats", () => {
  it("computes min/max/mean over valid months only", () => {
    const stats = seriesStats([0.2, null, 0.4, 0.6, null]);
    expect(stats).toMatchObject({ min: 0.2, max: 0.6, count: 3 });
    expect(stats!.mean).toBeCloseTo(0.4);
  });

  it("returns null for an all-no-data series", () => {
    expect(seriesStats([null, null])).toBeNull();
  });
});

describe("scales", () => {
  it("maps gradient position onto the layer scale", () => {
    expect(scaleValue(0.5, PROBE_SCALES.snow)).toBe(50);
    expect(scaleValue(0.75, PROBE_SCALES.ndvi)).toBe(0.75);
  });

  it("marks physical vs fraction-of-scale layers", () => {
    expect(PROBE_SCALES.ndvi.calibrated).toBe(true);
    expect(PROBE_SCALES.snow.calibrated).toBe(true);
    // Calibrated from GIBS colormap metadata (see lib/colormap.ts).
    expect(PROBE_SCALES.lst.calibrated).toBe(true);
    expect(PROBE_SCALES.lst.unit).toBe("K");
    // Terrain's shaded-relief legend stays inversion-ambiguous — honest
    // fraction-of-scale, no fake Kelvin.
    expect(PROBE_SCALES.terrain.calibrated).toBe(false);
  });

  it("maps calibrated physical scales onto real values", () => {
    // Mid-ramp air temperature: 220 + 0.5 × (310 − 220) = 265 K.
    expect(scaleValue(0.5, PROBE_SCALES.airtemp)).toBe(265);
    expect(
      formatProbeValue(
        scaleValue(0.5, PROBE_SCALES.airtemp),
        PROBE_SCALES.airtemp
      )
    ).toBe("265.0 K");
  });

  it("formats values with the unit", () => {
    expect(formatProbeValue(78.4, PROBE_SCALES.snow)).toBe("78.4 %");
    expect(formatProbeValue(0.634, PROBE_SCALES.ndvi)).toBe("0.634");
  });

  it("resolves the quantization step rather than the scale's span", () => {
    // The span-keyed rule this replaced gave every scale wider than ten units
    // zero decimals, printing a value coarser than its own uncertainty.
    for (const [id, scale] of Object.entries(PROBE_SCALES)) {
      if (!scale.calibrated) continue;
      const printed = formatProbeValue(scaleValue(0.5, scale), scale);
      const decimals = printed.split(" ")[0].split(".")[1]?.length ?? 0;
      expect(decimals, id).toBe(csvDecimals(scale));
      // Two neighbouring LUT steps must not collapse onto the same string,
      // or the readout is hiding a difference the method can measure.
      const step = quantizationStep(scale);
      expect(
        formatProbeValue(scaleValue(0.5, scale) + step, scale),
        id
      ).not.toBe(printed);
    }
  });

  it("keeps sub-millimetre precipitation distinct from a rain-free month", () => {
    // Monthly means over arid and semi-arid land sit below 1 mm/day. Whole-
    // millimetre rounding printed all of them — and true zero — as "0 mm/day".
    const arid = formatProbeValue(0.4, PROBE_SCALES.precip);
    expect(arid).toBe("0.4 mm/hr");
    expect(arid).not.toBe(formatProbeValue(0, PROBE_SCALES.precip));
  });

  it("keeps a 2 m air-temperature departure visible on the anomaly axis", () => {
    // GLDAS interannual anomalies are a few tenths of a kelvin; rounding to
    // the nearest kelvin erased the sign as well as the magnitude.
    expect(formatProbeValue(0.6, PROBE_SCALES.airtemp)).toBe("0.6 K");
    expect(formatProbeValue(-0.6, PROBE_SCALES.airtemp)).toBe("-0.6 K");
  });
});

describe("quantified uncertainty", () => {
  it("derives the quantization step from the LUT resolution", () => {
    expect(quantizationStep(PROBE_SCALES.ndvi)).toBeCloseTo(1 / 255);
    expect(quantizationStep(PROBE_SCALES.snow)).toBeCloseTo(100 / 255);
  });

  it("chooses decimals that resolve the step without inventing precision", () => {
    expect(csvDecimals(PROBE_SCALES.ndvi)).toBe(3); // step ≈ 0.004
    expect(csvDecimals(PROBE_SCALES.snow)).toBe(1); // step ≈ 0.4 %
  });

  it("states ± half a step with the unit", () => {
    expect(uncertaintyText(PROBE_SCALES.ndvi)).toBe("±0.002");
    expect(uncertaintyText(PROBE_SCALES.snow)).toBe("±0.2 %");
  });
});

describe("probePlotRange", () => {
  it("charts the full ramp before any value has landed", () => {
    expect(probePlotRange([])).toEqual({ lo: 0, hi: 1 });
    expect(probePlotRange([null, null])).toEqual({ lo: 0, hi: 1 });
  });

  it("fits a record sitting in one corner of the ramp, with a margin", () => {
    // Colorado precipitation: 0–3.9 mm/day on a 0–43.2 mm/day ramp.
    const { lo, hi } = probePlotRange([0, null, 0.05, 0.09]);
    expect(lo).toBe(0);
    expect(hi).toBeCloseTo(0.099, 6);
  });

  it("never magnifies a flat record past the minimum span", () => {
    const { lo, hi } = probePlotRange([0.5, 0.5, 0.5]);
    expect(hi - lo).toBeCloseTo(0.022, 6);
    expect((lo + hi) / 2).toBeCloseTo(0.5, 6);
  });

  it("stays inside the ramp at its top end", () => {
    const { lo, hi } = probePlotRange([0.95, 1]);
    expect(hi).toBe(1);
    expect(lo).toBeCloseTo(0.945, 6);
  });
});

describe("buildProbeCsv", () => {
  const meta = {
    layerLabel: "Vegetation (NDVI)",
    wmsLayer: "MODIS_Terra_L3_NDVI_Monthly",
    lat: -3.4653,
    lon: -62.2159,
    scale: PROBE_SCALES.ndvi,
    mode: "point" as const,
    imageWidth: 1024,
    imageHeight: 512,
    generatedIso: "2026-07-03T12:00:00Z",
  };
  const csv = buildProbeCsv(
    meta,
    [
      { year: 2000, month: 3 },
      { year: 2000, month: 4 },
    ],
    [0.8123, null]
  );

  it("carries provenance in comment headers", () => {
    expect(csv).toContain("# gibs_layer: MODIS_Terra_L3_NDVI_Monthly");
    expect(csv).toContain("# lat: -3.4653");
    expect(csv).toContain("APPROXIMATE");
    expect(csv).toContain("# generated: 2026-07-03T12:00:00Z");
    expect(csv).toContain("point probe");
  });

  it("carries a trend statement for a long enough series", () => {
    const months: { year: number; month: number }[] = [];
    const values: (number | null)[] = [];
    for (let y = 2000; y <= 2007; y++) {
      for (const m of [1, 7]) {
        months.push({ year: y, month: m });
        // Rising NDVI (0..1 gradient positions): a real, testable trend.
        values.push((m === 1 ? 0.2 : 0.5) + (y - 2000) * 0.02);
      }
    }
    const trended = buildProbeCsv(meta, months, values);
    expect(trended).toContain("# trend_method: seasonal Mann-Kendall");
    expect(trended).toMatch(/# trend_sens_slope: \+0\.\d+\/decade/);
    expect(trended).toContain("# trend_significant: true");
    // A two-month series (the fixture `csv`) is too short — no trend headers.
    expect(csv).not.toContain("# trend_method");
  });

  it("cites the source dataset when the layer names one", () => {
    const cited = buildProbeCsv(
      {
        ...meta,
        dataset: {
          shortName: "MOD13A3",
          version: "061",
          doi: "10.5067/MODIS/MOD13A3.061",
          title: "MODIS/Terra Vegetation Indices Monthly L3 Global 1km",
        },
      },
      [{ year: 2001, month: 1 }],
      [0.5]
    );
    expect(cited).toContain(
      "# data_product: MOD13A3 v061: MODIS/Terra Vegetation Indices Monthly L3 Global 1km"
    );
    expect(cited).toContain(
      "# data_doi: https://doi.org/10.5067/MODIS/MOD13A3.061"
    );
    // Without a dataset the headers are simply absent — never empty lines.
    expect(csv).not.toContain("# data_product");
    expect(csv).not.toContain("# data_doi");
  });

  it("writes one row per month with anomaly, empty for no-data", () => {
    const rows = csv
      .trim()
      .split("\n")
      .filter((l) => !l.startsWith("#"));
    // Single March sample → March climatology = itself → anomaly 0.
    // Three decimals: NDVI's quantization step is 1/255 ≈ 0.004 — printing
    // the old fixed 4 was precision the method doesn't have.
    expect(rows).toEqual([
      "year_month,value,anomaly",
      "2000-03,0.812,0.000",
      "2000-04,,",
    ]);
  });

  it("writes values on the layer scale (snow fractions become percent)", () => {
    const snowCsv = buildProbeCsv(
      { ...meta, scale: PROBE_SCALES.snow },
      [{ year: 2001, month: 1 }],
      [0.62]
    );
    // One decimal: snow's step is 100/255 ≈ 0.4 %.
    expect(snowCsv).toContain("2001-01,62.0,0.0");
  });

  it("states the quantization uncertainty in the header", () => {
    expect(csv).toContain("# uncertainty: ±0.002 colormap quantization");
  });

  it("adds a valid_fraction column for averaged modes only", () => {
    const regionCsv = buildProbeCsv(
      {
        ...meta,
        mode: "region" as const,
        sampledBounds: { south: -4, north: -3, west: -63, east: -62 },
      },
      [
        { year: 2001, month: 1 },
        { year: 2001, month: 2 },
      ],
      [0.5, null],
      undefined,
      [0.87, 0.1]
    );
    expect(regionCsv).toContain("# valid_fraction:");
    expect(regionCsv).toContain("year_month,value,anomaly,valid_fraction");
    expect(regionCsv).toContain("2001-01,0.500,0.000,0.87");
    // A null month keeps its fraction — 0.10 explains *why* it's null.
    expect(regionCsv).toContain("2001-02,,,0.10");
    // Point mode: no coverage column even if fractions are passed.
    const pointCsv = buildProbeCsv(
      meta,
      [{ year: 2001, month: 1 }],
      [0.5],
      undefined,
      [1]
    );
    expect(pointCsv).toContain("year_month,value,anomaly\n");
    expect(pointCsv).not.toContain("valid_fraction");
  });

  it("preserves unavailable numeric and coverage states as empty cells", () => {
    const unavailableFractions = new Array<number>(4);
    unavailableFractions[1] = Number.NaN;
    unavailableFractions[2] = -0.01;
    unavailableFractions[3] = 1.01;
    const unavailableCsv = buildProbeCsv(
      {
        ...meta,
        mode: "region" as const,
        sampledBounds: { south: -4, north: -3, west: -63, east: -62 },
      },
      [
        { year: 2001, month: 1 },
        { year: 2001, month: 2 },
        { year: 2001, month: 3 },
        { year: 2001, month: 4 },
      ],
      [Number.NaN, Number.POSITIVE_INFINITY, null, 0.5],
      [Number.NEGATIVE_INFINITY, Number.NaN, null, 0],
      unavailableFractions
    );
    const rows = unavailableCsv
      .trim()
      .split("\n")
      .filter((line) => !line.startsWith("#"));

    expect(rows).toEqual([
      "year_month,value,anomaly,valid_fraction",
      "2001-01,,,",
      "2001-02,,,",
      "2001-03,,,",
      "2001-04,0.500,0.000,",
    ]);
    expect(unavailableCsv).not.toMatch(/NaN|Infinity/);
  });

  it("records the drawn-region sampling layout without claiming resolution", () => {
    const regionCsv = buildProbeCsv(
      {
        ...meta,
        mode: "region" as const,
        sampledBounds: { south: -4, north: -3, west: -63, east: -62 },
        regionSampling: {
          latitudeGridSize: 8,
          longitudeGridSize: 16,
          candidatePointCount: 128,
          sourcePixelCount: 120,
        },
      },
      [{ year: 2001, month: 1 }],
      [0.5]
    );
    expect(regionCsv).toContain(
      "# sampling_grid: 8x16 geographic cell centres (latitude x longitude)"
    );
    expect(regionCsv).toContain("# sampling_candidates: 128");
    expect(regionCsv).toContain(
      "# sampled_source_pixels: 120 unique rendered-image pixels"
    );
  });

  it("names a searched boundary and labels its box as an extent, not the mean's area", () => {
    const boundaryMeta = {
      ...meta,
      mode: "boundary" as const,
      sampledBounds: { south: 25.8, north: 36.5, west: -106.6, east: -93.5 },
      boundaryName: "Texas, United States",
      geometrySampling: {
        gridSize: 28,
        interiorPointCount: 402,
        retainedPointCount: 402,
        sourcePixelCount: 398,
        strategy: "boundary-grid" as const,
      },
    };
    const csv = buildProbeCsv(boundaryMeta, [{ year: 2001, month: 1 }], [0.5]);
    expect(csv).toContain("# RoamingEye boundary probe");
    expect(csv).toContain(
      "# boundary: Texas; United States (OpenStreetMap contributors via Nominatim; ODbL)"
    );
    expect(csv).toContain("# boundary_extent: 25.800 -106.600 36.500 -93.500");
    expect(csv).not.toContain("# region:");
    expect(csv).toContain(
      "# sampling_grid: 28x28 cells over the boundary extent; 402 inside the boundary, 402 sampled"
    );

    const pointCsv = buildProbeCsv(
      {
        ...boundaryMeta,
        geometrySampling: {
          ...boundaryMeta.geometrySampling,
          strategy: "boundary-point" as const,
        },
      },
      [{ year: 2001, month: 1 }],
      [0.5]
    );
    expect(pointCsv).toContain("not a mean over the boundary");
    expect(pointCsv).not.toContain("# sampling_grid:");
  });

  it("stamps tool version and reproduction URL when provided", () => {
    const stamped = buildProbeCsv(
      {
        ...meta,
        toolVersion: "1.0.0",
        viewUrl:
          "https://zkwizard.github.io/RoamingEye/#layer=ndvi&t=2026-05&probe=-3.4653,-62.2159",
      },
      [{ year: 2001, month: 1 }],
      [0.5]
    );
    expect(stamped).toContain("# tool_version: 1.0.0");
    expect(stamped).toContain(
      "# view_url: https://zkwizard.github.io/RoamingEye/#layer=ndvi&t=2026-05&probe=-3.4653,-62.2159"
    );
    // The stamped link must actually reproduce the view it claims to.
    const hash = stamped.match(/# view_url: [^#\n]*#(.*)/)?.[1] ?? "";
    const restored = decodeViewState(hash);
    expect(restored.layer).toBe("ndvi");
    expect(restored.month).toEqual({ year: 2026, month: 5 });
    // A stamped link from before the hash carried a sampling mode — the shape
    // still sitting in already-published CSVs. It reopens as a point probe.
    expect(restored.probe).toEqual({
      kind: "point",
      lat: -3.4653,
      lon: -62.2159,
      mode: "point",
    });
    // Headers stay optional — a meta without them produces no empty lines.
    expect(csv).not.toContain("# tool_version");
    expect(csv).not.toContain("# view_url");
  });

  it("records the region bounds in area mode", () => {
    const areaCsv = buildProbeCsv(
      {
        ...meta,
        mode: "area" as const,
        sampledBounds: { south: -4, north: -3, west: -63, east: -62 },
      },
      [{ year: 2001, month: 1 }],
      [0.5]
    );
    expect(areaCsv).toContain("area probe");
    expect(areaCsv).toContain(
      "# region: -4.000 -63.000 -3.000 -62.000 (S W N E)"
    );
  });

  // The header block declares what it sampled and then hands the reader a link
  // to reproduce it. Those two must agree: an area mean whose `view_url`
  // reopens as a point median is a file that contradicts itself, and it is the
  // file a citation would travel in. The mode used to be absent from the hash,
  // so it always disagreed for area probes.
  it("stamps a reproduction URL whose sampling mode matches the header", () => {
    for (const mode of ["point", "area"] as const) {
      const csvText = buildProbeCsv(
        {
          ...meta,
          mode,
          sampledBounds:
            mode === "area"
              ? { south: -4, north: -3, west: -63, east: -62 }
              : undefined,
          viewUrl: `https://roamingeye.org/#${encodeViewState({
            layer: "ndvi",
            probe: { kind: "point", lat: meta.lat, lon: meta.lon, mode },
          })}`,
        },
        [{ year: 2001, month: 1 }],
        [0.5]
      );
      expect(csvText).toContain(`# RoamingEye ${mode} probe`);
      const hash = csvText.match(/# view_url: [^#\n]*#(.*)/)?.[1] ?? "";
      const restored = decodeViewState(hash);
      expect(restored.probe).toMatchObject({ kind: "point", mode });
    }
  });

  // Same contract for the third kind of export. A drawn region's file declares
  // its box in a `# region:` header, and the box is the whole identity of the
  // mean — the link has to come back to the same one, not to a bare globe.
  it("stamps a reproduction URL carrying the region the header declares", () => {
    const bounds = { south: -4.5, north: -3, west: -63.25, east: -62 };
    const regionCsv = buildProbeCsv(
      {
        ...meta,
        mode: "region" as const,
        sampledBounds: bounds,
        viewUrl: `https://roamingeye.org/#${encodeViewState({
          layer: "ndvi",
          probe: { kind: "region", bounds },
        })}`,
      },
      [{ year: 2001, month: 1 }],
      [0.5]
    );
    expect(regionCsv).toContain("# RoamingEye region probe");
    expect(regionCsv).toContain(
      "# region: -4.500 -63.250 -3.000 -62.000 (S W N E)"
    );
    const hash = regionCsv.match(/# view_url: [^#\n]*#(.*)/)?.[1] ?? "";
    expect(decodeViewState(hash).probe).toEqual({ kind: "region", bounds });
  });

  it("marks an antimeridian-crossing region unambiguously", () => {
    const seamCsv = buildProbeCsv(
      {
        ...meta,
        mode: "region" as const,
        sampledBounds: { south: -18, north: -14, west: 178, east: 182 },
      },
      [{ year: 2001, month: 1 }],
      [0.5]
    );
    // Normalized longitudes, west > east — the RFC 7946 bbox convention.
    expect(seamCsv).toContain(
      "# region: -18.000 178.000 -14.000 -178.000 (S W N E): crosses the antimeridian (west > east)"
    );
  });
});

describe("dragBounds", () => {
  it("normalizes corners regardless of drag direction", () => {
    const expected = { south: -5, north: 10, west: 20, east: 40 };
    expect(dragBounds({ lat: -5, lon: 20 }, { lat: 10, lon: 40 })).toEqual(
      expected
    );
    expect(dragBounds({ lat: 10, lon: 40 }, { lat: -5, lon: 20 })).toEqual(
      expected
    );
  });

  it("clamps latitudes away from the poles", () => {
    const b = dragBounds({ lat: -89.9, lon: 0 }, { lat: 89.9, lon: 10 });
    expect(b.south).toBe(-85);
    expect(b.north).toBe(85);
  });

  it("takes the short arc across the antimeridian", () => {
    // A drag from 178°E across the seam to 178°W is a 4° box, not 356°.
    const b = dragBounds({ lat: -18, lon: 178 }, { lat: -16, lon: -178 });
    expect(b).toEqual({ south: -18, north: -16, west: 178, east: 182 });
    // Direction-independent, like the non-crossing case.
    expect(dragBounds({ lat: -16, lon: -178 }, { lat: -18, lon: 178 })).toEqual(
      b
    );
    expect(crossesAntimeridian(b)).toBe(true);
  });

  it("leaves wide but non-crossing drags alone", () => {
    const b = dragBounds({ lat: 0, lon: -80 }, { lat: 10, lon: 80 });
    expect(b).toEqual({ south: 0, north: 10, west: -80, east: 80 });
    expect(crossesAntimeridian(b)).toBe(false);
  });
});

describe("normalizeLon", () => {
  it("wraps continuous longitudes into [-180, 180)", () => {
    expect(normalizeLon(181)).toBe(-179);
    expect(normalizeLon(-181)).toBe(179);
    expect(normalizeLon(360)).toBe(0);
    expect(normalizeLon(540)).toBe(-180);
    expect(normalizeLon(179.5)).toBe(179.5);
    expect(normalizeLon(-180)).toBe(-180);
  });
});

describe("boundsUsable", () => {
  it("rejects stray clicks and accepts real boxes", () => {
    expect(boundsUsable({ south: 0, north: 0.05, west: 0, east: 0.05 })).toBe(
      false
    );
    expect(boundsUsable({ south: 0, north: 1, west: 0, east: 0.1 })).toBe(
      false
    );
    expect(boundsUsable({ south: 0, north: 1, west: 0, east: 1 })).toBe(true);
  });
});

describe("regionGridSize", () => {
  it("scales with the box span within bounds", () => {
    expect(regionGridSize({ south: 0, north: 1, west: 0, east: 1 })).toBe(8); // small boxes stay dense
    expect(regionGridSize({ south: 0, north: 4, west: 0, east: 4 })).toBe(16);
    expect(regionGridSize({ south: -20, north: 20, west: -30, east: 30 })).toBe(
      28
    ); // continental boxes cap
  });

  it("uses the larger of the two spans", () => {
    expect(regionGridSize({ south: 0, north: 0.5, west: 0, east: 5 })).toBe(20);
  });
});

describe("regionGridDimensions", () => {
  it("sizes each axis independently for narrow regions", () => {
    const bounds = { south: 0, north: 0.5, west: 0, east: 5 };
    expect(regionGridDimensions(bounds)).toEqual({
      latitude: 8,
      longitude: 20,
    });
    expect(gridPoints(bounds, 8, 20)).toHaveLength(160);
  });

  it("preserves the per-axis sampling caps", () => {
    expect(
      regionGridDimensions({
        south: -20,
        north: 20,
        west: -30,
        east: 30,
      })
    ).toEqual({ latitude: 28, longitude: 28 });
  });
});
