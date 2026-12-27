import { describe, it, expect, vi, afterEach } from "vitest";
import {
  afterSharpPicture,
  afterSharpVisit,
  describeDomainsUrl,
  isObservableDay,
  isObservableMonth,
  newestRainDayWithPicture,
  parseDomainEndDate,
  parseLatestFromDomains,
  rainPixelsPresent,
  refreshDataLatest,
  FRESHNESS_FAMILIES,
  freshnessProbeFrom,
} from "./freshness";
import { resetRainLatestDay, scrubberMonths } from "./rainTimeline";
import {
  LAYERS,
  DATA_LATEST,
  addMonths,
  compareYm,
  monthRangeForLayer,
  type LayerId,
  type YearMonth,
} from "./timeline";
import { fetchWithRetry } from "./net";

vi.mock("./net", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./net")>();
  return { ...actual, fetchWithRetry: vi.fn() };
});

// The real response shape (captured live from GIBS, 2026-07).
const DOMAINS_XML =
  `<Domains xmlns:ows='http://www.opengis.net/ows/1.1'><SpaceDomain>` +
  `<BoundingBox miny='-90' maxx='180' crs='urn:ogc:def:crs:OGC:2:84' minx='-180' maxy='90'/>` +
  `</SpaceDomain><DimensionDomain><ows:Identifier>time</ows:Identifier>` +
  `<Domain>2020-02-01/2025-03-01/P1M,2025-05-01/2026-05-01/P1M</Domain>` +
  `<Size>2</Size></DimensionDomain></Domains>`;

describe("parseLatestFromDomains", () => {
  it("returns the largest interval end across all intervals", () => {
    expect(parseLatestFromDomains(DOMAINS_XML)).toEqual({
      year: 2026,
      month: 5,
    });
  });

  it("handles a single interval", () => {
    expect(
      parseLatestFromDomains("<Domain>2025-05-01/2026-06-01/P1M</Domain>")
    ).toEqual({ year: 2026, month: 6 });
  });

  it("handles a bare date (no interval syntax)", () => {
    expect(parseLatestFromDomains("<Domain>2026-07-01</Domain>")).toEqual({
      year: 2026,
      month: 7,
    });
  });

  it("returns null for malformed responses: never moves the timeline", () => {
    expect(parseLatestFromDomains("")).toBeNull();
    expect(parseLatestFromDomains("<html>gateway error</html>")).toBeNull();
    expect(parseLatestFromDomains("<Domain></Domain>")).toBeNull();
    expect(
      parseLatestFromDomains("<Domain>not-a-date/either</Domain>")
    ).toBeNull();
    expect(parseLatestFromDomains("<Domain>2026-99-01</Domain>")).toBeNull();
  });
});

describe("isObservableMonth", () => {
  // Mid-month, so "the current month" is unambiguously in progress.
  const now = new Date("2026-08-14T09:30:00Z");

  it("accepts past months and the in-progress current month", () => {
    expect(isObservableMonth({ year: 2026, month: 7 }, now)).toBe(true);
    expect(isObservableMonth({ year: 2026, month: 8 }, now)).toBe(true);
    expect(isObservableMonth({ year: 2000, month: 3 }, now)).toBe(true);
  });

  it("rejects a month that has not begun", () => {
    expect(isObservableMonth({ year: 2026, month: 9 }, now)).toBe(false);
    expect(isObservableMonth({ year: 2028, month: 1 }, now)).toBe(false);
  });

  it("judges the boundary in UTC, not local time", () => {
    // 23:30 on the last day of August in UTC — a UTC+2 clock is already in
    // September, but September is not observable yet.
    const lastInstant = new Date("2026-08-31T23:30:00Z");
    expect(isObservableMonth({ year: 2026, month: 9 }, lastInstant)).toBe(
      false
    );
    expect(isObservableMonth({ year: 2026, month: 8 }, lastInstant)).toBe(true);
  });
});

describe("describeDomainsUrl", () => {
  it("asks for a layer's own time domain from just before the baseline", () => {
    const url = describeDomainsUrl("ndvi", { year: 2026, month: 5 });
    expect(url).toContain("REQUEST=DescribeDomains");
    expect(url).toContain("LAYER=MODIS_Terra_L3_NDVI_Monthly");
    expect(url).toContain("TILEMATRIXSET=1km");
    // The slash must stay literal — GIBS 400s a percent-encoded range.
    expect(url).toContain("TIME=2026-04-01/2028-01-01");
  });

  it("uses each probe layer's identifier and matrix set", () => {
    const lstUrl = describeDomainsUrl("lst", { year: 2026, month: 5 });
    expect(lstUrl).toContain(
      "LAYER=MODIS_Terra_L3_Land_Surface_Temp_Monthly_Day"
    );
    expect(lstUrl).toContain("TILEMATRIXSET=2km");
  });
});

describe("refreshDataLatest (per-product families)", () => {
  const mocked = vi.mocked(fetchWithRetry);

  // Pin the clock: the observability ceiling is judged against it, so these
  // cases must not depend on when the suite runs. Well past the compiled
  // baseline, so every fixture month below is observable.
  const NOW = new Date("2026-12-15T00:00:00Z");

  const domainsResponse = (end: string): Response =>
    new Response(`<Domain>2020-01-01/${end}/P1M</Domain>`);

  /** A month as the day-stamp DescribeDomains reports it. */
  const day = (m: YearMonth): string =>
    `${m.year}-${String(m.month).padStart(2, "0")}-01`;

  /** Route the mock by the probe layer named in the request URL. An
   *  unlisted probe rejects, which is how a family is failed in a test. */
  function respondByLayer(
    ends: Partial<Record<LayerId, string | Error>>
  ): void {
    mocked.mockImplementation((url: string) => {
      const probe = FRESHNESS_FAMILIES.map((f) => f.probe).find((id) =>
        url.includes(`LAYER=${LAYERS[id].wmsLayer}`)
      );
      const end = probe ? ends[probe] : undefined;
      if (end === undefined || end instanceof Error) {
        return Promise.reject(end ?? new Error("network down"));
      }
      return Promise.resolve(domainsResponse(end));
    });
  }

  const dynamicLayers = FRESHNESS_FAMILIES.flatMap((f) => f.layers);
  // The compiled baselines, captured before any test pins over them. The
  // lagging layers *have* one and must get it back — deleting it would hand
  // them the global DATA_LATEST and silently undo the lag they encode.
  const compiled = new Map(
    dynamicLayers.map((id) => [id, LAYERS[id].latest] as const)
  );

  afterEach(() => {
    resetRainLatestDay();
    // Pins mutate the shared LAYERS config; restore them between tests.
    for (const id of dynamicLayers) {
      const layer = LAYERS[id] as { latest?: YearMonth };
      const baseline = compiled.get(id);
      if (baseline) layer.latest = baseline;
      else delete layer.latest;
    }
    mocked.mockReset();
  });

  it("covers each verified layer exactly once, and nothing static", () => {
    // Families partition their layers: a layer inheriting two products'
    // schedules would take whichever answer landed last.
    expect(new Set(dynamicLayers).size).toBe(dynamicLayers.length);
    for (const id of dynamicLayers) {
      expect(LAYERS[id].static ?? false).toBe(false);
    }
    // Every atmosphere layer is verified — the lag in their compiled
    // baselines is what made a boot check worth having.
    expect(dynamicLayers).toContain("airtemp");
    expect(dynamicLayers).toContain("aerosol");
    expect(dynamicLayers).toContain("precip");
    expect(dynamicLayers).toContain("swe");
  });

  it("keeps snow water equivalent on its own AU_MoSno probe", () => {
    const swe = FRESHNESS_FAMILIES.find((f) => f.probe === "swe");
    expect(swe?.layers).toEqual(["swe"]);
    expect(swe?.product).toBe("AU_MoSno");
    expect(LAYERS.swe.dataset?.shortName).toBe("AU_MoSno");
    expect(LAYERS.swe.dataset?.doi).not.toBe(LAYERS.snow.dataset?.doi);
  });

  it("does not pin snow water equivalent onto the advertised empty September 2025", async () => {
    respondByLayer({ swe: "2025-09-01" });
    await expect(refreshDataLatest(NOW)).resolves.toBe(false);
    expect(LAYERS.swe.latest).toEqual({ year: 2025, month: 8 });
    expect(monthRangeForLayer(LAYERS.swe).at(-1)).toEqual({
      year: 2025,
      month: 8,
    });
  });

  it("still extends snow water equivalent when a later served month appears", async () => {
    respondByLayer({ swe: "2025-10-01" });
    await expect(refreshDataLatest(NOW)).resolves.toBe(true);
    expect(LAYERS.swe.latest).toEqual({ year: 2025, month: 10 });
    expect(monthRangeForLayer(LAYERS.swe).at(-1)).toEqual({
      year: 2025,
      month: 10,
    });
  });

  it("a family's probe speaks for layers that share its granule", () => {
    // Rain is daily GPM IMERG. Soil stays on GLDAS. They no longer share
    // a granule, a short name, or a DOI, so each has its own probe.
    const rain = FRESHNESS_FAMILIES.find((f) => f.probe === "precip");
    const soil = FRESHNESS_FAMILIES.find((f) => f.probe === "soil");
    expect(rain?.layers).toEqual(["precip"]);
    expect(rain?.product).toBe("GPM_3IMERGHH");
    expect(soil?.layers).toEqual(["soil"]);
    expect(soil?.product).toBe("GLDAS_NOAH025_M");
    expect(LAYERS.soil.dataset?.shortName).not.toBe(
      LAYERS.precip.dataset?.shortName
    );
    expect(LAYERS.soil.dataset?.doi).not.toBe(LAYERS.precip.dataset?.doi);
    // MERRA-2 air temperature and aerosol are NOT: different collections
    // (M2TMNXSLV vs M2TMNXAER), so they get a probe each.
    expect(LAYERS.airtemp.dataset?.shortName).not.toBe(
      LAYERS.aerosol.dataset?.shortName
    );
  });

  it("all families fail → false, nothing moves", async () => {
    respondByLayer({});
    await expect(refreshDataLatest(NOW)).resolves.toBe(false);
    const end = monthRangeForLayer(LAYERS.lst).at(-1);
    expect(end).toEqual(compiled.get("lst"));
  });

  it("a lagging product never rides the leader's extension", async () => {
    // NDVI two months ahead of its own baseline, LST one, snow unreachable.
    // The global month is now rain's December pin, which sits on the clock
    // used here, so extending from DATA_LATEST would land in a month that
    // has not begun and be discarded.
    const ndviFloor = compiled.get("ndvi")!;
    const lstFloor = compiled.get("lst")!;
    respondByLayer({
      ndvi: day(addMonths(ndviFloor, 2)),
      lst: day(addMonths(lstFloor, 1)),
      snow: new Error("timeout"),
    });
    // Two months past November 2026 is January 2027, so this case needs a
    // clock after that month has begun. The shared NOW is still December.
    await expect(
      refreshDataLatest(new Date("2027-02-01T00:00:00Z"))
    ).resolves.toBe(true);
    expect(monthRangeForLayer(LAYERS.ndvi).at(-1)).toEqual(
      addMonths(ndviFloor, 2)
    );
    expect(monthRangeForLayer(LAYERS.evi).at(-1)).toEqual(
      addMonths(ndviFloor, 2)
    );
    // LST is offered only its own verified end…
    expect(monthRangeForLayer(LAYERS.lst).at(-1)).toEqual(
      addMonths(lstFloor, 1)
    );
    // …and the failed family stays on the pre-refresh baseline even though
    // the global latest has moved past it (the old single-probe design
    // would have dragged both to the leader's end — blank months).
    expect(monthRangeForLayer(LAYERS.snow).at(-1)).toEqual(
      compiled.get("snow")
    );
    // The lagging families answered nothing, so they hold their own
    // compiled baselines — well behind the month NDVI just verified.
    expect(monthRangeForLayer(LAYERS.airtemp).at(-1)).toEqual(
      compiled.get("airtemp")
    );
    expect(monthRangeForLayer(LAYERS.precip).at(-1)).toEqual(
      compiled.get("precip")
    );
  });

  it("answers at or behind the baseline change nothing (never backward)", async () => {
    const before = monthRangeForLayer(LAYERS.ndvi).at(-1);
    respondByLayer({
      ndvi: "2020-01-01",
      lst: "2020-01-01",
      snow: "2020-01-01",
    });
    await expect(refreshDataLatest(NOW)).resolves.toBe(false);
    expect(monthRangeForLayer(LAYERS.ndvi).at(-1)).toEqual(before);
  });

  it("a domain end past the current month is discarded, not offered", async () => {
    // The DescribeDomains window runs two years ahead (describeDomainsUrl), so
    // a declared-but-unproduced domain end is parseable and plausible-looking.
    // Accepting it would put ~13 months of 404-ing tiles on the timeline.
    // Captured per layer: MOD13A3 and MOD10CM keep separate compiled ends.
    const beforeNdvi = monthRangeForLayer(LAYERS.ndvi).at(-1);
    const beforeSnow = monthRangeForLayer(LAYERS.snow).at(-1);
    respondByLayer({
      ndvi: "2028-01-01",
      lst: "2028-01-01",
      snow: "2028-01-01",
    });
    await expect(refreshDataLatest(NOW)).resolves.toBe(false);
    expect(monthRangeForLayer(LAYERS.ndvi).at(-1)).toEqual(beforeNdvi);
    expect(monthRangeForLayer(LAYERS.snow).at(-1)).toEqual(beforeSnow);
  });

  it("one family's future end cannot drag the others forward", async () => {
    // Each family falls back to its OWN compiled floor, not a shared one.
    const ndviFloor = compiled.get("ndvi")!;
    const lstFloor = compiled.get("lst")!;
    const day = (m: YearMonth): string =>
      `${m.year}-${String(m.month).padStart(2, "0")}-01`;
    respondByLayer({
      ndvi: "2030-01-01", // declared domain runs ahead of production
      lst: day(addMonths(lstFloor, 1)), // genuinely published
      snow: day(compiled.get("snow")!),
    });
    await expect(refreshDataLatest(NOW)).resolves.toBe(true);
    // NDVI falls back to the curated baseline rather than to LST's month:
    // rejecting an answer must not borrow another product's schedule.
    expect(monthRangeForLayer(LAYERS.ndvi).at(-1)).toEqual(ndviFloor);
    expect(monthRangeForLayer(LAYERS.evi).at(-1)).toEqual(ndviFloor);
    expect(monthRangeForLayer(LAYERS.lst).at(-1)).toEqual(
      addMonths(lstFloor, 1)
    );
  });

  it("a lagging family extends to a verified end below the global baseline", async () => {
    // The defect this covers: soil (GLDAS) trails the global rain pin, so
    // its verified end sits under DATA_LATEST. Measured against the global
    // floor it looked like a stale answer and was discarded.
    const baseline = compiled.get("soil")!;
    const verified = addMonths(baseline, 2);
    expect(compareYm(verified, DATA_LATEST)).toBeLessThan(0);

    respondByLayer({ soil: day(verified) });
    await expect(refreshDataLatest()).resolves.toBe(true);
    expect(monthRangeForLayer(LAYERS.soil).at(-1)).toEqual(verified);
    // Rain is a different product and must not move with soil.
    expect(monthRangeForLayer(LAYERS.precip).at(-1)).toEqual(
      compiled.get("precip")
    );
  });

  it("a failed lagging family falls back to its own baseline, not the global", async () => {
    // The mirror risk: inheriting DATA_LATEST would advertise months
    // MERRA-2 has not published — blank tiles offered as observations.
    respondByLayer({});
    await expect(refreshDataLatest()).resolves.toBe(false);
    for (const id of ["airtemp", "aerosol"] as const) {
      expect(monthRangeForLayer(LAYERS[id]).at(-1)).toEqual(compiled.get(id));
      expect(compareYm(LAYERS[id].latest!, DATA_LATEST)).toBeLessThan(0);
    }
  });

  it("an answer behind a lagging family's own baseline is ignored", async () => {
    // Forward-only applies per family: a shrunken domain must not rewind a
    // record the compiled baseline already vouches for.
    const baseline = compiled.get("aerosol")!;
    respondByLayer({ aerosol: day(addMonths(baseline, -3)) });
    await expect(refreshDataLatest()).resolves.toBe(false);
    expect(monthRangeForLayer(LAYERS.aerosol).at(-1)).toEqual(baseline);
  });

  it("asks SST from its compiled end, which trails the global baseline", () => {
    // The catalog contract used to pass DATA_LATEST here. SST's live domain
    // ends at its compiled April 2026 pin, so a window opened at the July
    // baseline starts in June and GIBS returns an empty time domain. Boot
    // asks from this floor and still parses April. The two must stay the
    // same function.
    const family = FRESHNESS_FAMILIES.find((f) => f.probe === "sst");
    expect(family).toBeDefined();
    const from = freshnessProbeFrom(family!);
    expect(from).toEqual(LAYERS.sst.latest);
    expect(compareYm(from, DATA_LATEST)).toBeLessThan(0);
    const open = addMonths(from, -1);
    expect(describeDomainsUrl("sst", from)).toContain(
      `TIME=${open.year}-${String(open.month).padStart(2, "0")}-01/`
    );
  });

  it("keeps the rain day already shown when the newer map is blank", async () => {
    const rainNow = new Date("2026-12-27T00:00:00Z");
    const pictured = await newestRainDayWithPicture(
      { year: 2026, month: 12, day: 26 },
      rainNow,
      async (day) => day.day === 25
    );
    expect(pictured).toBeNull();
    expect(rainPixelsPresent([0, 0, 0, 0, 10, 20, 30, 0])).toBe(false);
    expect(rainPixelsPresent([0, 0, 0, 0, 10, 20, 30, 255])).toBe(true);
  });

  it("extends rain to a newer day inside the same month", async () => {
    const rainNow = new Date("2026-12-26T00:00:00Z");
    const before = scrubberMonths(LAYERS.precip).at(-1);
    expect(before).toEqual({ year: 2026, month: 12, day: 25 });
    respondByLayer({ precip: "2026-12-26" });
    await expect(refreshDataLatest(rainNow)).resolves.toBe(true);
    expect(scrubberMonths(LAYERS.precip).at(-1)).toEqual({
      year: 2026,
      month: 12,
      day: 26,
    });
    expect(monthRangeForLayer(LAYERS.precip).at(-1)).toEqual({
      year: 2026,
      month: 12,
    });
  });

  it("does not offer a rain day that has not happened yet", async () => {
    const rainNow = new Date("2026-12-26T00:00:00Z");
    respondByLayer({ precip: "2026-12-27" });
    await expect(refreshDataLatest(rainNow)).resolves.toBe(false);
    expect(scrubberMonths(LAYERS.precip).at(-1)?.day).toBe(25);
    expect(isObservableDay({ year: 2026, month: 12, day: 27 }, rainNow)).toBe(
      false
    );
    expect(
      parseDomainEndDate("<Domain>2026-05-27/2026-12-25/P1D</Domain>")
    ).toEqual({ year: 2026, month: 12, day: 25 });
  });

  it("falls back from an unpublished rain day named by the probe", async () => {
    const rainNow = new Date("2026-06-01T00:00:00Z");
    respondByLayer({ precip: "2026-05-26" });
    await expect(refreshDataLatest(rainNow)).resolves.toBe(false);
    expect(scrubberMonths(LAYERS.precip).at(-1)).toEqual({
      year: 2026,
      month: 12,
      day: 25,
    });
  });

  it("asks a lagging family about its own baseline, not the global month", () => {
    // The window opens one month before the family's floor; anchoring it to
    // DATA_LATEST would start the query after months it needs to discover.
    // Derived, not literal: this assertion must survive a pin bump (the
    // month after DATA_LATEST is a moving target — see phenologyBaseline).
    const floor = LAYERS.soil.latest!;
    const url = describeDomainsUrl("soil", floor);
    const open = addMonths(floor, -1);
    expect(url).toContain(
      `TIME=${open.year}-${String(open.month).padStart(2, "0")}-01/`
    );
    expect(compareYm(floor, DATA_LATEST)).toBeLessThan(0);
  });
});

afterEach(() => {
  delete (globalThis as { __Q__?: string }).__Q__;
  delete (globalThis as { location?: unknown }).location;
  vi.useRealTimers();
});

describe("afterSharpPicture", () => {
  it("continues immediately when no prime photo is in flight", async () => {
    await expect(afterSharpPicture()).resolves.toBeUndefined();
    (globalThis as { __Q__?: string }).__Q__ = "sharp";
    await expect(afterSharpPicture()).resolves.toBeUndefined();
  });

  it("waits out a prime photo and continues once it is sharp", async () => {
    vi.useFakeTimers();
    (globalThis as { __Q__?: string }).__Q__ = "prime";
    let settled = false;
    const pending = afterSharpPicture().then(() => {
      settled = true;
    });
    await vi.advanceTimersByTimeAsync(199);
    expect(settled).toBe(false);
    (globalThis as { __Q__?: string }).__Q__ = "sharp";
    await vi.advanceTimersByTimeAsync(200);
    await pending;
    expect(settled).toBe(true);
  });

  it("does not idle-wait on a default globe view", async () => {
    vi.useFakeTimers();
    (globalThis as { __Q__?: string }).__Q__ = "sharp";
    (globalThis as { location?: { hash: string } }).location = {
      hash: "#lat=10&lon=20&alt=1.7",
    };
    let settled = false;
    const pending = afterSharpVisit().then(() => {
      settled = true;
    });
    await Promise.resolve();
    await pending;
    expect(settled).toBe(true);
    delete (globalThis as { location?: unknown }).location;
  });

  it("holds a street visit and continues once the camera is higher", async () => {
    vi.useFakeTimers();
    (globalThis as { __Q__?: string }).__Q__ = "sharp";
    (globalThis as { location?: { hash: string } }).location = {
      hash: "#lat=48.86&lon=2.35&alt=-0.005",
    };
    let settled = false;
    const pending = afterSharpVisit().then(() => {
      settled = true;
    });
    await vi.advanceTimersByTimeAsync(500);
    expect(settled).toBe(false);
    (globalThis as { location?: { hash: string } }).location = {
      hash: "#lat=48.86&lon=2.35&alt=0.4",
    };
    await vi.advanceTimersByTimeAsync(250);
    await pending;
    expect(settled).toBe(true);
    delete (globalThis as { location?: unknown }).location;
  });

  it("continues if the sharp photo never arrives", async () => {
    vi.useFakeTimers();
    (globalThis as { __Q__?: string }).__Q__ = "prime";
    const pending = afterSharpPicture(1000);
    await vi.advanceTimersByTimeAsync(999);
    let settled = false;
    void pending.then(() => {
      settled = true;
    });
    await vi.advanceTimersByTimeAsync(1);
    expect(settled).toBe(true);
  });
});
