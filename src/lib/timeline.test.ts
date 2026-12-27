import { describe, it, expect } from "vitest";
import {
  ymToIndex,
  indexToYm,
  addMonths,
  compareYm,
  formatYm,
  buildMonthRange,
  isAvailable,
  isUnpublished,
  ymEqual,
  fractionToIndex,
  indexToFraction,
  gibsWmsUrl,
  clampIndexToLayer,
  monthRangeForLayer,
  nearestMonthIndex,
  nearestTimelineIndex,
  neighboringPublishedMonths,
  formatTimelineLabel,
  utcYearMonth,
  LAYERS,
  DATA_LATEST,
  type YearMonth,
} from "./timeline";
import { FRESHNESS_FAMILIES, isObservableMonth } from "./freshness";
import { scrubberMonths } from "./rainTimeline";
import { sourceTileLevel } from "./tiles";

describe("coarse monthly tile caps", () => {
  it("stops every over-zoomed science layer at its source grid", () => {
    expect(sourceTileLevel(LAYERS.aerosol.wmts!)).toBe(0);
    expect(sourceTileLevel(LAYERS.airtemp.wmts!)).toBe(0);
    expect(sourceTileLevel(LAYERS.precip.wmts!)).toBe(2);
    expect(sourceTileLevel(LAYERS.soil.wmts!)).toBe(1);
    expect(sourceTileLevel(LAYERS.lst.wmts!)).toBe(3);
    expect(sourceTileLevel(LAYERS.snow.wmts!)).toBe(3);
    expect(sourceTileLevel(LAYERS.swe.wmts!)).toBe(1);
    expect(sourceTileLevel(LAYERS.sst.wmts!)).toBe(3);
    // These already match the source grid, so the cap is the published level.
    expect(sourceTileLevel(LAYERS.ndvi.wmts!)).toBe(LAYERS.ndvi.wmts!.maxLevel);
    expect(sourceTileLevel(LAYERS.evi.wmts!)).toBe(LAYERS.evi.wmts!.maxLevel);
    expect(sourceTileLevel(LAYERS.landcover.wmts!)).toBe(
      LAYERS.landcover.wmts!.maxLevel
    );
    expect(sourceTileLevel(LAYERS.terrain.wmts!)).toBe(
      LAYERS.terrain.wmts!.maxLevel
    );
    expect(sourceTileLevel(LAYERS.water.wmts!)).toBe(
      LAYERS.water.wmts!.maxLevel
    );
    expect(sourceTileLevel(LAYERS.nightlights.wmts!)).toBe(
      LAYERS.nightlights.wmts!.maxLevel
    );
  });
});

describe("year/month arithmetic", () => {
  it("round-trips index <-> year/month", () => {
    for (const ym of [
      { year: 2000, month: 1 },
      { year: 2021, month: 6 },
      { year: 2026, month: 12 },
    ]) {
      expect(indexToYm(ymToIndex(ym))).toEqual(ym);
    }
  });

  it("addMonths crosses year boundaries both ways", () => {
    expect(addMonths({ year: 2025, month: 11 }, 3)).toEqual({
      year: 2026,
      month: 2,
    });
    expect(addMonths({ year: 2026, month: 1 }, -2)).toEqual({
      year: 2025,
      month: 11,
    });
  });

  it("compareYm orders chronologically", () => {
    expect(
      compareYm({ year: 2021, month: 6 }, { year: 2021, month: 7 })
    ).toBeLessThan(0);
    expect(
      compareYm({ year: 2022, month: 1 }, { year: 2021, month: 12 })
    ).toBeGreaterThan(0);
    expect(compareYm({ year: 2024, month: 4 }, { year: 2024, month: 4 })).toBe(
      0
    );
  });

  it("formats a label", () => {
    expect(formatYm({ year: 2026, month: 6 })).toBe("Jun 2026");
  });
});

describe("buildMonthRange", () => {
  it("returns `count` months ending at `end`, oldest first", () => {
    const range = buildMonthRange({ year: 2026, month: 5 }, 60);
    expect(range).toHaveLength(60);
    expect(range[0]).toEqual({ year: 2021, month: 6 });
    expect(range[range.length - 1]).toEqual({ year: 2026, month: 5 });
  });

  it("is strictly consecutive", () => {
    const range = buildMonthRange({ year: 2023, month: 3 }, 5);
    for (let i = 1; i < range.length; i++) {
      expect(ymToIndex(range[i]) - ymToIndex(range[i - 1])).toBe(1);
    }
  });
});

describe("isAvailable", () => {
  it("respects the layer start and the layer's own published end", () => {
    // Derived from the pin, not from DATA_LATEST: every dynamic layer now
    // carries its own verified end, and MOD13A3 trails the global newest.
    const end = LAYERS.ndvi.latest ?? DATA_LATEST;
    expect(isAvailable(LAYERS.ndvi, { year: 1999, month: 12 })).toBe(false);
    expect(isAvailable(LAYERS.ndvi, LAYERS.ndvi.start)).toBe(true);
    expect(isAvailable(LAYERS.ndvi, end)).toBe(true);
    expect(isAvailable(LAYERS.ndvi, addMonths(end, 1))).toBe(false);
  });
});

describe("slider position mapping", () => {
  it("maps endpoints", () => {
    expect(fractionToIndex(0, 60)).toBe(0);
    expect(fractionToIndex(1, 60)).toBe(59);
    expect(indexToFraction(0, 60)).toBe(0);
    expect(indexToFraction(59, 60)).toBe(1);
  });

  it("snaps to the nearest index and clamps out-of-range input", () => {
    expect(fractionToIndex(0.5, 61)).toBe(30);
    expect(fractionToIndex(-0.2, 60)).toBe(0);
    expect(fractionToIndex(1.5, 60)).toBe(59);
  });

  it("round-trips index -> fraction -> index", () => {
    const count = 60;
    for (const i of [0, 7, 30, 59]) {
      expect(fractionToIndex(indexToFraction(i, count), count)).toBe(i);
    }
  });
});

describe("clampIndexToLayer", () => {
  const months = buildMonthRange({ year: 2026, month: 5 }, 60); // Jun 2021 → May 2026

  it("keeps the index for a layer that covers the latest month", () => {
    expect(clampIndexToLayer(months, 59, LAYERS.ndvi)).toBe(59);
  });

  it("snaps back to a covered month for a lagging layer", () => {
    const idx = clampIndexToLayer(months, 59, LAYERS.sst); // monthly SST lags
    expect(months[idx]).toEqual(LAYERS.sst.latest);
  });

  it("leaves earlier indices untouched", () => {
    expect(clampIndexToLayer(months, 10, LAYERS.precip)).toBe(10);
  });
});

describe("gibsWmsUrl", () => {
  it("targets GIBS WMS with the layer and month", () => {
    const url = gibsWmsUrl(LAYERS.ndvi, { year: 2021, month: 6 });
    expect(url).toContain("gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi");
    expect(url).toContain("LAYERS=MODIS_Terra_L3_NDVI_Monthly");
    expect(url).toContain("TIME=2021-06-01");
    expect(url).toContain("REQUEST=GetMap");
  });

  it("zero-pads single-digit months", () => {
    const url = gibsWmsUrl(LAYERS.snow, { year: 2024, month: 1 });
    expect(url).toContain("TIME=2024-01-01");
  });

  it("honours custom dimensions", () => {
    const url = gibsWmsUrl(
      LAYERS.ndvi,
      { year: 2021, month: 6 },
      { width: 1024, height: 512 }
    );
    expect(url).toContain("WIDTH=1024");
    expect(url).toContain("HEIGHT=512");
  });

  it("can ask for a transparent PNG so no-data does not paint the oceans black", () => {
    const url = gibsWmsUrl(
      LAYERS.ndvi,
      { year: 2021, month: 6 },
      { format: "image/png", transparent: true }
    );
    expect(url).toContain("FORMAT=image%2Fpng");
    expect(url).toContain("TRANSPARENT=TRUE");
  });

  it("leaves no-data opaque unless transparency is requested", () => {
    const url = gibsWmsUrl(LAYERS.ndvi, { year: 2021, month: 6 });
    expect(url).not.toContain("TRANSPARENT");
  });
});

describe("monthRangeForLayer", () => {
  it("spans the layer's full record, start to latest", () => {
    const range = monthRangeForLayer(LAYERS.ndvi); // 2000-03 → its own end
    expect(range[0]).toEqual({ year: 2000, month: 3 });
    expect(range[range.length - 1]).toEqual(LAYERS.ndvi.latest ?? DATA_LATEST);
    expect(range.length).toBeGreaterThan(300); // 26+ years of months
  });

  it("respects a layer's own latest month", () => {
    // MERRA-2 trails the MODIS composites, so airtemp's record must stop at
    // its own pin. Both the end and the length are read off that pin. The
    // record is contiguous as of 2026-12-25, so the length is the full span.
    const end = LAYERS.airtemp.latest!;
    const gaps = LAYERS.airtemp.unpublished?.length ?? 0;
    const range = monthRangeForLayer(LAYERS.airtemp); // 1980-01 → end
    expect(range[0]).toEqual({ year: 1980, month: 1 });
    expect(range[range.length - 1]).toEqual(end);
    expect(range.length).toBe((end.year - 1980) * 12 + end.month - gaps);
  });

  it("is consecutive for a layer with no declared distribution gaps", () => {
    // Was asserted on sst, whose record is not in fact contiguous: GIBS
    // advertises it as five disjoint ranges. lst declares no gaps, so it is
    // the honest fixture for the consecutive case; the layers that do declare
    // gaps assert their own discontinuities below.
    expect(LAYERS.lst.unpublished).toBeUndefined();
    const range = monthRangeForLayer(LAYERS.lst);
    for (let i = 1; i < range.length; i++) {
      expect(ymToIndex(range[i])).toBe(ymToIndex(range[i - 1]) + 1);
    }
  });
});

describe("MOD13A3 distribution gap (NDVI/EVI, April 2025)", () => {
  // GIBS advertises the vegetation-index time dimension as two disjoint
  // ranges — 2000-03/2025-03 and 2025-05/2026-06 — so April 2025 was never
  // distributed and its tile 404s. The gap is a property of the product, not
  // of the surface: nothing was observed to be missing that month.
  const GAP = { year: 2025, month: 4 };

  it("declares the gap on both MOD13A3 layers, and on no other product", () => {
    expect(LAYERS.ndvi.unpublished).toEqual([GAP]);
    // NDVI and EVI are two fields of the same granule, so the gap is shared.
    expect(LAYERS.evi.unpublished).toEqual(LAYERS.ndvi.unpublished);
    // Other products declare their own gaps; none of them is this month.
    const alsoDeclaring = Object.values(LAYERS)
      .filter((layer) => layer.unpublished?.length)
      .filter((layer) => layer.id !== "ndvi" && layer.id !== "evi");
    expect(alsoDeclaring.map((layer) => layer.id)).toEqual([
      "sst",
      "water",
      "snow",
      "swe",
      "nightlights",
    ]);
    for (const layer of alsoDeclaring) {
      expect(isUnpublished(layer, GAP)).toBe(false);
    }
  });

  it("reports the gap month as unavailable, inside the record", () => {
    expect(isUnpublished(LAYERS.ndvi, GAP)).toBe(true);
    expect(isAvailable(LAYERS.ndvi, GAP)).toBe(false);
    // It is genuinely interior: the months on either side are published.
    expect(isAvailable(LAYERS.ndvi, { year: 2025, month: 3 })).toBe(true);
    expect(isAvailable(LAYERS.ndvi, { year: 2025, month: 5 })).toBe(true);
    expect(compareYm(GAP, LAYERS.ndvi.start)).toBeGreaterThan(0);
    expect(compareYm(GAP, DATA_LATEST)).toBeLessThan(0);
  });

  it("drops the gap from the enumerated record, leaving the rest intact", () => {
    const end = LAYERS.ndvi.latest ?? DATA_LATEST;
    const range = monthRangeForLayer(LAYERS.ndvi);
    expect(range.some((ym) => ymEqual(ym, GAP))).toBe(false);
    expect(range[0]).toEqual({ year: 2000, month: 3 });
    expect(range[range.length - 1]).toEqual(end);
    // Exactly one month short of the contiguous span it would otherwise be.
    const span = ymToIndex(end) - ymToIndex(LAYERS.ndvi.start) + 1;
    expect(range.length).toBe(span - 1);
  });

  it("leaves the record's only discontinuity at the declared gap", () => {
    const range = monthRangeForLayer(LAYERS.evi);
    const breaks = range
      .slice(1)
      .filter((ym, i) => ymToIndex(ym) !== ymToIndex(range[i]) + 1);
    expect(breaks).toEqual([{ year: 2025, month: 5 }]);
  });

  it("keeps a layer with no declared gap contiguous", () => {
    expect(LAYERS.lst.unpublished).toBeUndefined();
    expect(isUnpublished(LAYERS.lst, GAP)).toBe(false);
    expect(isAvailable(LAYERS.lst, GAP)).toBe(true);
  });

  it("still steps the scrubber across the gap without landing in it", () => {
    const range = monthRangeForLayer(LAYERS.ndvi);
    // Asking for the missing month snaps to a neighbour that exists.
    const nearest = range[nearestMonthIndex(range, GAP)];
    expect(ymEqual(nearest, GAP)).toBe(false);
    expect(Math.abs(ymToIndex(nearest) - ymToIndex(GAP))).toBe(1);
  });
});

describe("MODIS/Aqua SST distribution gaps (daytime monthly composite)", () => {
  // GIBS advertises this layer's time dimension as five disjoint ranges, so
  // five months inside the record were never distributed and their tiles 404.
  // Unlike absent SST *pixels* — cloud, sea ice, and sun glint all withhold a
  // thermal-IR retrieval, which is a real statement about the sea surface —
  // these months carry no observation at all.
  const GAPS = [
    { year: 2022, month: 11 },
    { year: 2022, month: 12 },
    { year: 2023, month: 6 },
    { year: 2023, month: 10 },
    { year: 2025, month: 12 },
  ];
  const sstLatest = LAYERS.sst.latest ?? DATA_LATEST;

  it("declares exactly the five months GIBS omits, in order", () => {
    expect(LAYERS.sst.unpublished).toEqual(GAPS);
  });

  it("reports every gap as unavailable but interior to the record", () => {
    for (const gap of GAPS) {
      expect(isUnpublished(LAYERS.sst, gap)).toBe(true);
      expect(isAvailable(LAYERS.sst, gap)).toBe(false);
      expect(compareYm(gap, LAYERS.sst.start)).toBeGreaterThan(0);
      expect(compareYm(gap, sstLatest)).toBeLessThan(0);
    }
  });

  it("keeps the month on each side of every gap available", () => {
    for (const gap of GAPS) {
      const before = addMonths(gap, -1);
      const after = addMonths(gap, 1);
      // Nov/Dec 2022 are consecutive, so a neighbour can be another gap.
      if (!isUnpublished(LAYERS.sst, before)) {
        expect(isAvailable(LAYERS.sst, before)).toBe(true);
      }
      if (!isUnpublished(LAYERS.sst, after)) {
        expect(isAvailable(LAYERS.sst, after)).toBe(true);
      }
    }
  });

  it("drops the gaps from the enumerated record and nothing else", () => {
    const range = monthRangeForLayer(LAYERS.sst);
    for (const gap of GAPS) {
      expect(range.some((ym) => ymEqual(ym, gap))).toBe(false);
    }
    expect(range[0]).toEqual({ year: 2002, month: 7 });
    expect(range[range.length - 1]).toEqual(sstLatest);
    const span = ymToIndex(sstLatest) - ymToIndex(LAYERS.sst.start) + 1;
    expect(range.length).toBe(span - GAPS.length);
  });

  it("leaves discontinuities only where a gap was declared", () => {
    const range = monthRangeForLayer(LAYERS.sst);
    const resumesAfterBreak = range
      .slice(1)
      .filter((ym, i) => ymToIndex(ym) !== ymToIndex(range[i]) + 1);
    // Four breaks, not five: Nov and Dec 2022 form one two-month gap.
    expect(resumesAfterBreak).toEqual([
      { year: 2023, month: 1 },
      { year: 2023, month: 7 },
      { year: 2023, month: 11 },
      { year: 2026, month: 1 },
    ]);
  });

  it("thins the same-calendar-month baselines the gaps fall in", () => {
    // The scientific cost of the gaps: a December or June SST anomaly is
    // measured against one fewer year than the record's span implies. This
    // pins that the shortfall is now visible to callers rather than silently
    // filled by a month that would have 404'd.
    const range = monthRangeForLayer(LAYERS.sst);
    const decembers = range.filter((ym) => ym.month === 12);
    expect(decembers.some((ym) => ym.year === 2022)).toBe(false);
    expect(decembers.some((ym) => ym.year === 2025)).toBe(false);
    // 2002-07 → 2026-03 spans 24 Decembers (2002…2025) less the two skipped.
    expect(decembers.length).toBe(22);
    const junes = range.filter((ym) => ym.month === 6);
    expect(junes.some((ym) => ym.year === 2023)).toBe(false);
  });

  it("snaps the scrubber to a published month instead of into a gap", () => {
    const range = monthRangeForLayer(LAYERS.sst);
    for (const gap of GAPS) {
      const nearest = range[nearestMonthIndex(range, gap)];
      expect(isUnpublished(LAYERS.sst, nearest)).toBe(false);
      expect(isAvailable(LAYERS.sst, nearest)).toBe(true);
    }
  });

  it("does not leak the SST gaps onto another product's layer", () => {
    // The sibling *night* SST layer skips a different set of months, which is
    // why these are distribution artifacts and not an ocean signal. Nothing
    // else in the catalog shares this product's record.
    for (const gap of GAPS) {
      expect(isUnpublished(LAYERS.lst, gap)).toBe(false);
      expect(isAvailable(LAYERS.airtemp, gap)).toBe(true);
    }
  });
});

describe("AMSRU2 snow water equivalent record", () => {
  it("starts in August 2012 and skips the advertised empty September 2025", () => {
    expect(LAYERS.swe.start).toEqual({ year: 2012, month: 8 });
    expect(LAYERS.swe.latest).toEqual({ year: 2025, month: 8 });
    expect(LAYERS.swe.unpublished).toEqual([{ year: 2025, month: 9 }]);
    expect(isUnpublished(LAYERS.swe, { year: 2025, month: 9 })).toBe(true);
    expect(isAvailable(LAYERS.swe, { year: 2025, month: 8 })).toBe(true);
    expect(isAvailable(LAYERS.swe, { year: 2012, month: 7 })).toBe(false);
    const months = monthRangeForLayer(LAYERS.swe);
    expect(months[0]).toEqual({ year: 2012, month: 8 });
    expect(months.at(-1)).toEqual({ year: 2025, month: 8 });
    expect(months).not.toContainEqual({ year: 2025, month: 9 });
  });
});

describe("MOD10CM distribution gaps (monthly snow cover)", () => {
  // GIBS advertises the snow layer's time dimension as seven disjoint ranges,
  // so six months inside the record were never distributed and their tiles
  // 404. Unlike a *low* covered-area value — cloud and polar darkness both
  // withhold an optical retrieval, and the monthly average over the cloud-free
  // days is what MOD10CM reports — these months carry no observation at all.
  const GAPS = [
    { year: 2000, month: 8 },
    { year: 2001, month: 6 },
    { year: 2002, month: 3 },
    { year: 2003, month: 12 },
    { year: 2016, month: 2 },
    { year: 2022, month: 10 },
  ];
  const snowLatest = LAYERS.snow.latest ?? DATA_LATEST;

  it("declares exactly the six months GIBS omits, in order", () => {
    expect(LAYERS.snow.unpublished).toEqual(GAPS);
  });

  it("reports every gap as unavailable but interior to the record", () => {
    for (const gap of GAPS) {
      expect(isUnpublished(LAYERS.snow, gap)).toBe(true);
      expect(isAvailable(LAYERS.snow, gap)).toBe(false);
      expect(compareYm(gap, LAYERS.snow.start)).toBeGreaterThan(0);
      expect(compareYm(gap, snowLatest)).toBeLessThan(0);
    }
  });

  it("keeps the month on each side of every gap available", () => {
    // No two MOD10CM gaps are adjacent, so every neighbour must be published.
    for (const gap of GAPS) {
      expect(isAvailable(LAYERS.snow, addMonths(gap, -1))).toBe(true);
      expect(isAvailable(LAYERS.snow, addMonths(gap, 1))).toBe(true);
    }
  });

  it("drops the gaps from the enumerated record and nothing else", () => {
    const range = monthRangeForLayer(LAYERS.snow);
    for (const gap of GAPS) {
      expect(range.some((ym) => ymEqual(ym, gap))).toBe(false);
    }
    expect(range[0]).toEqual({ year: 2000, month: 3 });
    expect(range[range.length - 1]).toEqual(snowLatest);
    const span = ymToIndex(snowLatest) - ymToIndex(LAYERS.snow.start) + 1;
    expect(range.length).toBe(span - GAPS.length);
  });

  it("leaves discontinuities only where a gap was declared", () => {
    const range = monthRangeForLayer(LAYERS.snow);
    const resumesAfterBreak = range
      .slice(1)
      .filter((ym, i) => ymToIndex(ym) !== ymToIndex(range[i]) + 1);
    // Six separate one-month gaps, so six breaks — the months that resume
    // each of GIBS's seven advertised ranges after the first.
    expect(resumesAfterBreak).toEqual([
      { year: 2000, month: 9 },
      { year: 2001, month: 7 },
      { year: 2002, month: 4 },
      { year: 2004, month: 1 },
      { year: 2016, month: 3 },
      { year: 2022, month: 11 },
    ]);
  });

  it("thins the snow-season baselines four of the gaps fall in", () => {
    // The scientific cost: 2001-06, 2002-03, 2003-12 and 2016-02 all sit
    // inside a hemispheric snow season, so a same-calendar-month baseline for
    // those months spans one fewer year than the record's length implies.
    const range = monthRangeForLayer(LAYERS.snow);
    for (const gap of GAPS) {
      const sameMonth = range.filter((ym) => ym.month === gap.month);
      expect(sameMonth.some((ym) => ym.year === gap.year)).toBe(false);
    }
    // February 2016 is gone, so the Februaries run 2001…2026 less that one.
    const februaries = range.filter((ym) => ym.month === 2);
    expect(februaries.some((ym) => ym.year === 2016)).toBe(false);
    expect(februaries.length).toBe(snowLatest.year - 2001 + 1 - 1);
  });

  it("snaps the scrubber to a published month instead of into a gap", () => {
    const range = monthRangeForLayer(LAYERS.snow);
    for (const gap of GAPS) {
      const nearest = range[nearestMonthIndex(range, gap)];
      expect(isUnpublished(LAYERS.snow, nearest)).toBe(false);
      expect(isAvailable(LAYERS.snow, nearest)).toBe(true);
      expect(Math.abs(ymToIndex(nearest) - ymToIndex(gap))).toBe(1);
    }
  });

  it("does not leak the snow gaps onto another product's layer", () => {
    // MOD10CM is its own product; nothing else in the catalog shares its
    // record, so no other layer may lose these months.
    for (const gap of GAPS) {
      expect(isUnpublished(LAYERS.lst, gap)).toBe(false);
      expect(isAvailable(LAYERS.lst, gap)).toBe(true);
    }
  });
});

describe("MERRA-2 2 m air temperature record", () => {
  // GIBS advertises this layer's time dimension as one contiguous range,
  // 1980-01-01/2026-10-01/P1M (WMTS GetCapabilities, 2026-12-25). December
  // 2023, January 2024 and May 2024 were omitted on 2026-08-11 and now
  // serve HTTP 200, so the catalog no longer pins them.
  const BACKFILLED = [
    { year: 2023, month: 12 },
    { year: 2024, month: 1 },
    { year: 2024, month: 5 },
  ];
  const airtempLatest = LAYERS.airtemp.latest ?? DATA_LATEST;

  it("declares no unpublished months", () => {
    expect(LAYERS.airtemp.unpublished).toBeUndefined();
  });

  it("keeps the backfilled months available and interior to the record", () => {
    for (const month of BACKFILLED) {
      expect(isUnpublished(LAYERS.airtemp, month)).toBe(false);
      expect(isAvailable(LAYERS.airtemp, month)).toBe(true);
      expect(compareYm(month, LAYERS.airtemp.start)).toBeGreaterThan(0);
      expect(compareYm(month, airtempLatest)).toBeLessThan(0);
    }
  });

  it("enumerates a contiguous record from start through latest", () => {
    const range = monthRangeForLayer(LAYERS.airtemp);
    for (const month of BACKFILLED) {
      expect(range.some((ym) => ymEqual(ym, month))).toBe(true);
    }
    expect(range[0]).toEqual({ year: 1980, month: 1 });
    expect(range[range.length - 1]).toEqual(airtempLatest);
    const span = ymToIndex(airtempLatest) - ymToIndex(LAYERS.airtemp.start) + 1;
    expect(range.length).toBe(span);
  });

  it("leaves the sibling MERRA-2 layer's contiguous record intact", () => {
    expect(LAYERS.aerosol.unpublished).toBeUndefined();
    for (const month of BACKFILLED) {
      expect(isUnpublished(LAYERS.aerosol, month)).toBe(false);
      expect(isAvailable(LAYERS.aerosol, month)).toBe(true);
    }
  });
});

describe("annual cadence (land cover)", () => {
  it("builds one January entry per year, oldest → newest", () => {
    const range = monthRangeForLayer(LAYERS.landcover); // 2001 → 2024, P1Y
    expect(range).toHaveLength(24);
    expect(range[0]).toEqual({ year: 2001, month: 1 });
    expect(range[range.length - 1]).toEqual({ year: 2024, month: 1 });
    for (const ym of range) expect(ym.month).toBe(1);
  });

  it("addresses GIBS by January 1st of the selected year", () => {
    const url = gibsWmsUrl(LAYERS.landcover, { year: 2020, month: 1 });
    expect(url).toContain("TIME=2020-01-01");
    expect(url).toContain(
      "LAYERS=MODIS_Combined_L3_IGBP_Land_Cover_Type_Annual"
    );
  });

  it("names the neighboring published years for close-up warming", () => {
    const range = monthRangeForLayer(LAYERS.landcover);
    const index = range.findIndex((ym) => ym.year === 2020);
    expect(index).toBeGreaterThan(0);
    expect(
      neighboringPublishedMonths(LAYERS.landcover, { year: 2020, month: 1 })
    ).toEqual([range[index - 1], range[index + 1]]);
  });

  it("labels annual entries with the bare year", () => {
    expect(
      formatTimelineLabel(LAYERS.landcover, { year: 2019, month: 1 })
    ).toBe("2019");
    expect(formatTimelineLabel(LAYERS.ndvi, { year: 2019, month: 6 })).toBe(
      "Jun 2019"
    );
  });
});

describe("nearestTimelineIndex", () => {
  it("lands on the named rain day instead of the first day of that month", () => {
    const months = scrubberMonths(LAYERS.precip);
    const latest = months[months.length - 1];
    expect(latest.day).toBeDefined();
    const index = nearestTimelineIndex(months, latest);
    expect(months[index]).toEqual(latest);
    expect(nearestMonthIndex(months, latest)).not.toBe(index);
  });
});

describe("nearestMonthIndex", () => {
  it("maps a month to the nearest annual entry", () => {
    const range = monthRangeForLayer(LAYERS.landcover);
    expect(nearestMonthIndex(range, { year: 2010, month: 5 })).toBe(9); // 2010
    expect(nearestMonthIndex(range, { year: 2010, month: 11 })).toBe(10); // → 2011
  });

  it("clamps to the record ends", () => {
    const range = monthRangeForLayer(LAYERS.landcover);
    expect(nearestMonthIndex(range, { year: 1990, month: 6 })).toBe(0);
    expect(nearestMonthIndex(range, { year: 2030, month: 6 })).toBe(
      range.length - 1
    );
  });

  it("is exact for consecutive monthly ranges", () => {
    // Was asserted on airtemp, whose record is not in fact contiguous: GIBS
    // advertises MERRA-2 2 m air temperature as three disjoint ranges. lst
    // declares no gaps, so it is the honest fixture for the consecutive case.
    expect(LAYERS.lst.unpublished).toBeUndefined();
    const start = LAYERS.lst.start;
    const range = monthRangeForLayer(LAYERS.lst);
    expect(nearestMonthIndex(range, start)).toBe(0);
    expect(nearestMonthIndex(range, { year: 2005, month: 7 })).toBe(
      ymToIndex({ year: 2005, month: 7 }) - ymToIndex(start)
    );
  });
});

describe("annual cadence (night lights)", () => {
  const GAPS = [
    { year: 2013, month: 1 },
    { year: 2014, month: 1 },
    { year: 2015, month: 1 },
  ];

  it("offers only the two years GIBS publishes", () => {
    expect(LAYERS.nightlights.cadence).toBe("annual");
    expect(LAYERS.nightlights.closed).toBe(true);
    expect(LAYERS.nightlights.wmsLayer).toBe("VIIRS_Black_Marble");
    expect(LAYERS.nightlights.wmts).toEqual({
      set: "500m",
      maxLevel: 7,
      ext: "png",
    });
    expect(LAYERS.nightlights.unpublished).toEqual(GAPS);
    expect(monthRangeForLayer(LAYERS.nightlights)).toEqual([
      { year: 2012, month: 1 },
      { year: 2016, month: 1 },
    ]);
  });

  it("refuses the unpublished years and anything outside the record", () => {
    expect(isAvailable(LAYERS.nightlights, { year: 2012, month: 1 })).toBe(
      true
    );
    expect(isAvailable(LAYERS.nightlights, { year: 2016, month: 1 })).toBe(
      true
    );
    for (const gap of GAPS) {
      expect(isUnpublished(LAYERS.nightlights, gap)).toBe(true);
      expect(isAvailable(LAYERS.nightlights, gap)).toBe(false);
    }
    expect(isAvailable(LAYERS.nightlights, { year: 2011, month: 1 })).toBe(
      false
    );
    expect(isAvailable(LAYERS.nightlights, { year: 2017, month: 1 })).toBe(
      false
    );
  });

  it("addresses GIBS by January 1st of the selected year", () => {
    const url = gibsWmsUrl(LAYERS.nightlights, { year: 2016, month: 1 });
    expect(url).toContain("TIME=2016-01-01");
    expect(url).toContain("LAYERS=VIIRS_Black_Marble");
    expect(
      formatTimelineLabel(LAYERS.nightlights, { year: 2012, month: 1 })
    ).toBe("2012");
  });

  it("stays out of the boot freshness probe", () => {
    expect(
      FRESHNESS_FAMILIES.some((family) => family.layers.includes("nightlights"))
    ).toBe(false);
  });

  it("warms the other published year, not the unpublished months beside it", () => {
    expect(
      neighboringPublishedMonths(LAYERS.nightlights, { year: 2016, month: 1 })
    ).toEqual([{ year: 2012, month: 1 }]);
    expect(
      neighboringPublishedMonths(LAYERS.nightlights, { year: 2012, month: 1 })
    ).toEqual([{ year: 2016, month: 1 }]);
  });
});

describe("compiled freshness baselines", () => {
  // These pins ARE the cold-boot timeline: what the app renders before the
  // DescribeDomains probe answers, and all it has if the probe fails. A
  // dynamic layer without one falls back to DATA_LATEST, which by
  // construction belongs to the *fastest*-publishing product — offering a
  // lagging layer months its producer has not released. Monthly ends
  // verified against GIBS DescribeDomains on 2026-12-25.
  const dynamicLayers = FRESHNESS_FAMILIES.flatMap((f) => f.layers);

  it("gives every probed layer its own verified end", () => {
    for (const id of dynamicLayers) {
      expect(LAYERS[id].latest).toBeDefined();
    }
  });

  it("opens Greenery on the newest compiled month, November 2026", () => {
    // Cold boot uses this pin until capabilities answer. July 2026 left
    // the slider five months behind and then jumped.
    expect(LAYERS.ndvi.latest).toEqual({ year: 2026, month: 11 });
    expect(LAYERS.evi.latest).toEqual({ year: 2026, month: 11 });
    const months = scrubberMonths(LAYERS.ndvi);
    expect(months[months.length - 1]).toEqual({ year: 2026, month: 11 });
    expect(months[0]).toEqual(LAYERS.ndvi.start);
  });

  it("pins the other monthly layers to their verified live ends", () => {
    expect(LAYERS.lst.latest).toEqual({ year: 2026, month: 11 });
    expect(LAYERS.snow.latest).toEqual({ year: 2026, month: 11 });
    expect(LAYERS.airtemp.latest).toEqual({ year: 2026, month: 10 });
    expect(LAYERS.aerosol.latest).toEqual({ year: 2026, month: 10 });
    expect(LAYERS.soil.latest).toEqual({ year: 2026, month: 8 });
    expect(LAYERS.sst.latest).toEqual({ year: 2026, month: 4 });
    expect(LAYERS.swe.latest).toEqual({ year: 2025, month: 8 });
    expect(LAYERS.swe.start).toEqual({ year: 2012, month: 8 });
  });

  it("never claims a month past the global newest", () => {
    for (const id of dynamicLayers) {
      expect(compareYm(LAYERS[id].latest!, DATA_LATEST)).toBeLessThanOrEqual(0);
    }
  });

  it("keeps DATA_LATEST equal to the fastest family's end", () => {
    // Not a month of its own: the global baseline is some product's real
    // record end, so it can never advertise a month nobody has published.
    const ends = dynamicLayers.map((id) => LAYERS[id].latest!);
    expect(ends.some((end) => compareYm(end, DATA_LATEST) === 0)).toBe(true);
  });

  it("keeps every pinned end inside the layer's own record", () => {
    for (const id of dynamicLayers) {
      const layer = LAYERS[id];
      expect(compareYm(layer.latest!, layer.start)).toBeGreaterThan(0);
      // A pin landing on an undistributed month would enumerate a 404.
      expect(isUnpublished(layer, layer.latest!)).toBe(false);
    }
  });
});

describe("utcYearMonth", () => {
  /**
   * An instant whose two calendars disagree, stated directly rather than by
   * moving the process onto another time zone: `process.env.TZ` is re-read
   * per worker at best, and vitest runs these files in a pool where the zone
   * is already cached, so a TZ-switching test passes alone and fails in the
   * suite. Reading the pair of getters apart is also the sharper assertion —
   * it says which clock the function is on, on a runner in any zone, where a
   * real Date can only show a difference if the runner is not already on UTC.
   *
   * `local` is the calendar a reader east of the meridian sees during the
   * first hours of their month, while UTC — the clock GIBS files its domains
   * under — is still on the previous one.
   */
  function instant(utc: YearMonth, local: YearMonth): Date {
    return {
      getUTCFullYear: () => utc.year,
      getUTCMonth: () => utc.month - 1,
      getFullYear: () => local.year,
      getMonth: () => local.month - 1,
    } as unknown as Date;
  }

  it("reads the UTC calendar where the local one has already turned", () => {
    // UTC+14 at 2026-09-01 03:00 local: UTC is still 2026-08-31.
    const now = instant({ year: 2026, month: 8 }, { year: 2026, month: 9 });
    expect(utcYearMonth(now)).toEqual({ year: 2026, month: 8 });
  });

  it("reads the UTC calendar where the local one has not turned yet", () => {
    // UTC-10 at 2026-08-31 19:00 local: UTC is already 2026-09-01.
    const now = instant({ year: 2026, month: 9 }, { year: 2026, month: 8 });
    expect(utcYearMonth(now)).toEqual({ year: 2026, month: 9 });
  });

  it("crosses the year boundary in UTC, not locally", () => {
    // The annual branch of the currency note derives "the newest year that
    // could have published" from this, so a local read advances it a year
    // early and reports a year as overdue while it is still running.
    const now = instant({ year: 2026, month: 12 }, { year: 2027, month: 1 });
    expect(utcYearMonth(now)).toEqual({ year: 2026, month: 12 });
  });

  it("agrees with the freshness gate about which month is current", () => {
    // The defect this authority closes: the status row measured the record's
    // lag against a local "today" while `isObservableMonth` refused answers
    // against a UTC one, so the two could name different current months.
    const now = instant({ year: 2026, month: 8 }, { year: 2026, month: 9 });
    const current = utcYearMonth(now);
    expect(isObservableMonth(current, now)).toBe(true);
    expect(isObservableMonth(addMonths(current, 1), now)).toBe(false);
    // The month the local clock would have named is exactly the one the
    // freshness gate rejects as not yet observable.
    expect(isObservableMonth({ year: 2026, month: 9 }, now)).toBe(false);
  });

  it("defaults to the real clock, in UTC", () => {
    const before = new Date();
    const got = utcYearMonth();
    const after = new Date();
    // Non-injected calls must still read UTC; the run may straddle a boundary.
    expect([before, after].map((d) => utcYearMonth(d))).toContainEqual(got);
  });
});
