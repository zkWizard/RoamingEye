import { fetchWithRetry } from "./net";
import {
  compareDays,
  lastPublishedRainDay,
  rainLatestDayStamp,
  setRainLatestDay,
} from "./rainTimeline";
import {
  LAYERS,
  DATA_LATEST,
  addMonths,
  extendDataLatest,
  setLayerLatest,
  compareYm,
  isUnpublished,
  utcYearMonth,
  type LayerId,
  type YearMonth,
} from "./timeline";

/**
 * Keeps the timeline fresh without code changes: NASA publishes a new month
 * of composites every few weeks, but DATA_LATEST is a compiled-in constant
 * that goes stale between releases. At boot we ask GIBS for the published
 * time domain and extend the runtime latest to the newest month that
 * actually exists.
 *
 * The ask is a WMTS **DescribeDomains** request — a few hundred bytes of XML
 * listing a layer's time intervals (e.g. `2025-05-01/2026-05-01/P1M`), so
 * there's no trial-and-error 404 noise. Crucially it is asked **per product
 * family**: MOD13A3 (ndvi/evi), MOD11C3 (lst), and MOD10CM (snow) are
 * different products on different production pipelines, and their monthly
 * composites do not always publish in lockstep. Each family's layers extend
 * only to that family's own verified end; a family whose check fails is
 * pinned to a baseline — never to another product's newest month.
 *
 * That baseline is per family, which is what lets the *lagging* products be
 * verified at all. Reanalysis (MERRA-2) and the land-surface model (GLDAS)
 * trail the MODIS composites by months, so they carry a compiled `latest`
 * of their own; falling back to the global DATA_LATEST would offer months
 * their producers have not published. Each family therefore falls back to
 * its own probe layer's compiled `latest` when it has one, and to the global
 * baseline when it does not — so a lagging family can extend forward on a
 * verified answer without a failed answer ever over-offering.
 */

/** One boot-verified product family: the layer probed, and who inherits. */
export interface FreshnessFamily {
  /** Layer whose DescribeDomains answer speaks for the family. */
  probe: LayerId;
  /** Layers sharing the probe's source product (same publication schedule). */
  layers: LayerId[];
  /** The product, for log/contract readability. */
  product: string;
}

/**
 * The boot-verified families, one per source product. Membership follows the
 * granule, not the theme: precipitation and soil moisture are two fields of
 * the same GLDAS granule (GLDAS_NOAH025_M 2.1, one DOI), so they publish
 * together and must extend together — pinning one without the other would
 * show two record ends for a single product.
 *
 * `sst` gained a family on 2026-08-15: its exclusion had left the timeline a
 * full publication behind for months at a time (compiled Mar 2026 while GIBS
 * served Apr), and nothing about the marine product makes it less probeable
 * than the others — the same DescribeDomains ask answers for it.
 *
 * `landcover` stays deliberately absent: an annual, categorical product whose
 * pin moves once a year is cheaper to verify by hand than to guard against a
 * declared-ahead annual domain; the yearly bump is tracked in docs/BACKLOG.md.
 * `nightlights` stays out too: GIBS serves two fixed years, 2012 and 2016,
 * not a rolling monthly product.
 */
export const FRESHNESS_FAMILIES: FreshnessFamily[] = [
  { probe: "ndvi", layers: ["ndvi", "evi"], product: "MOD13A3" },
  { probe: "lst", layers: ["lst"], product: "MOD11C3" },
  { probe: "snow", layers: ["snow"], product: "MOD10CM" },
  // AMSR2 monthly snow water equivalent is its own NSIDC product (AU_MoSno),
  // not the MODIS snow-cover granule, so it keeps a separate probe.
  { probe: "swe", layers: ["swe"], product: "AU_MoSno" },
  { probe: "airtemp", layers: ["airtemp"], product: "M2TMNXSLV" },
  { probe: "aerosol", layers: ["aerosol"], product: "M2TMNXAER" },
  // Rain and soil used to share one GLDAS granule. Rain is now daily GPM
  // IMERG, so it has its own probe. Soil stays on GLDAS.
  { probe: "precip", layers: ["precip"], product: "GPM_3IMERGHH" },
  { probe: "soil", layers: ["soil"], product: "GLDAS_NOAH025_M" },
  // Re-verified against GIBS DescribeDomains on 2026-11-22. The monthly
  // MODIS L3 SST family (Aqua and Terra, 4 km and 9 km, day and night) still
  // ends at 2026-04. There is no newer monthly SST layer in the catalog:
  // the layers that are current through November 2026 are daily swaths
  // (MODIS/VIIRS L2) or daily GHRSST analyses, which are a different product
  // than this clear-sky monthly composite. Boot asks from this compiled
  // floor, not from DATA_LATEST. A window opened at the global baseline
  // starts after April and comes back empty, which is the stall, not a
  // dead probe.
  { probe: "sst", layers: ["sst"], product: "MODIS_Aqua_SST_9km_Day" },
];

/**
 * Each family's fallback month, read at module load — before any pinning —
 * so a value written by one refresh can never become the floor a later
 * refresh falls back to. Every probe layer carries a verified compiled
 * `latest` (2026-08-15), so no family resolves its floor through the global
 * baseline any more; the `?? DATA_LATEST` fallback in `freshnessProbeFrom`
 * stays as a guard for a layer added without one.
 */
const COMPILED_FLOOR = new Map<LayerId, YearMonth | undefined>(
  FRESHNESS_FAMILIES.map((f) => [f.probe, LAYERS[f.probe].latest])
);

/**
 * The month a family's boot probe asks DescribeDomains from.
 *
 * This is the probe layer's compiled `latest`, captured above before any
 * pin, and the global baseline only when a layer was added without one.
 * The contract suite must use this same anchor. DescribeDomains intersects
 * the requested TIME range with the layer's domain, so a window opened at
 * DATA_LATEST starts after a lagging product's last granule and returns
 * `<Domain></Domain><Size>0</Size>`. That empty answer is the stall. The
 * boot probe, asked from this floor, still parses the real end.
 */
export function freshnessProbeFrom(family: FreshnessFamily): YearMonth {
  return COMPILED_FLOOR.get(family.probe) ?? DATA_LATEST;
}

/** DescribeDomains URL for a layer's time domain (exported for tests). */
export function describeDomainsUrl(layerId: LayerId, from: YearMonth): string {
  const layer = LAYERS[layerId];
  const start = addMonths(from, -1);
  const startDay = `${start.year}-${String(start.month).padStart(2, "0")}-01`;
  const params = new URLSearchParams({
    SERVICE: "WMTS",
    REQUEST: "DescribeDomains",
    VERSION: "1.0.0",
    LAYER: layer.wmsLayer,
    TILEMATRIXSET: layer.wmts?.set ?? "1km",
  });
  // TIME goes in raw: GIBS rejects a percent-encoded slash in the range
  // ("Invalid periods start date"), and the dates need no escaping.
  return (
    `https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/wmts.cgi?${params.toString()}` +
    `&TIME=${startDay}/${from.year + 2}-01-01`
  );
}

/**
 * Pull the newest month out of a DescribeDomains response. The time domain is
 * a comma-separated list of `start/end/period` intervals; the answer is the
 * largest interval end. Null for anything malformed — a broken response must
 * never move the timeline.
 */
export function parseLatestFromDomains(xml: string): YearMonth | null {
  const domain = /<Domain>([^<]*)<\/Domain>/.exec(xml)?.[1];
  if (!domain) return null;
  let latest: YearMonth | null = null;
  for (const interval of domain.split(",")) {
    const end = interval.split("/")[1] ?? interval.split("/")[0];
    const m = /^(\d{4})-(\d{2})-\d{2}$/.exec(end?.trim() ?? "");
    if (!m) continue;
    const ym = { year: Number(m[1]), month: Number(m[2]) };
    if (ym.month < 1 || ym.month > 12) continue;
    if (!latest || compareYm(ym, latest) > 0) latest = ym;
  }
  return latest;
}

/**
 * Is `ym` a month a monthly composite could actually cover? A month that has
 * not begun cannot have been observed, so an answer naming one is not data.
 *
 * This is worth checking because a *parseable* answer can still be wrong in
 * that direction: DescribeDomains is asked over a two-year forward window
 * (see describeDomainsUrl), and an interval end is the domain the layer
 * declares, not a granule that exists — a server that echoes the requested
 * range, or a layer whose declared domain runs ahead of production, hands
 * back a future month. Accepting it would put months of 404-ing tiles on the
 * timeline and present them as available observations.
 *
 * Only the physically impossible region is rejected. Whether the *current*
 * month has published yet is exactly what the probe is asked to find out, so
 * it is left to the answer. Judged in UTC, as GIBS dates its domains — through
 * `utcYearMonth`, which is that convention's one authority (lib/timeline.ts).
 */
export function isObservableMonth(ym: YearMonth, now: Date): boolean {
  return compareYm(ym, utcYearMonth(now)) <= 0;
}

/**
 * The newest day named by a DescribeDomains answer, or null when the
 * document has no date. Rain uses the day. Other families still use the
 * month from {@link parseLatestFromDomains}.
 */
export function parseDomainEndDate(xml: string): YearMonth | null {
  const domain = /<Domain>([^<]*)<\/Domain>/.exec(xml)?.[1];
  if (!domain) return null;
  let latest: YearMonth | null = null;
  for (const interval of domain.split(",")) {
    const end = interval.split("/")[1] ?? interval.split("/")[0];
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(end?.trim() ?? "");
    if (!match) continue;
    const day = Number(match[3]);
    const month = Number(match[2]);
    if (month < 1 || month > 12 || day < 1 || day > 31) continue;
    const ym = { year: Number(match[1]), month, day };
    if (!latest || dayStamp(ym) > dayStamp(latest)) latest = ym;
  }
  return latest;
}

function dayStamp(day: YearMonth): number {
  return Date.UTC(day.year, day.month - 1, day.day ?? 1);
}

/** How many advertised rain days to open before keeping the day already shown. */
const RAIN_PICTURE_WALK_DAYS = 7;

function shiftRainDay(day: YearMonth, delta: number): YearMonth {
  const date = new Date(Date.UTC(day.year, day.month - 1, day.day ?? 1));
  date.setUTCDate(date.getUTCDate() + delta);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

/** True when a decoded rain map has at least one painted pixel. */
export function rainPixelsPresent(rgba: ArrayLike<number>): boolean {
  for (let i = 3; i < rgba.length; i += 4) {
    if ((rgba[i] ?? 0) > 8) return true;
  }
  return false;
}

/**
 * GIBS can advertise an IMERG day whose GetMap is a blank PNG. A blank
 * newest day would wipe the rain comparison, so the day is kept only when
 * the world picture actually has rain or snow on it.
 */
export async function rainDayHasPicture(day: YearMonth): Promise<boolean> {
  if (
    typeof createImageBitmap !== "function" ||
    typeof OffscreenCanvas === "undefined"
  ) {
    return true;
  }
  const layer = LAYERS.precip;
  const params = new URLSearchParams({
    SERVICE: "WMS",
    REQUEST: "GetMap",
    VERSION: "1.3.0",
    LAYERS: layer.wmsLayer,
    CRS: "EPSG:4326",
    BBOX: "-90,-180,90,180",
    WIDTH: "128",
    HEIGHT: "64",
    FORMAT: "image/png",
    TRANSPARENT: "TRUE",
    TIME: `${day.year}-${String(day.month).padStart(2, "0")}-${String(day.day ?? 1).padStart(2, "0")}`,
  });
  try {
    const res = await fetchWithRetry(
      `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?${params.toString()}`,
      { retries: 1, timeoutMs: 10_000 }
    );
    const bitmap = await createImageBitmap(await res.blob());
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      bitmap.close();
      return false;
    }
    ctx.drawImage(bitmap, 0, 0);
    const snap = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
    bitmap.close();
    return rainPixelsPresent(snap.data);
  } catch {
    return false;
  }
}

/**
 * Newest advertised rain day that still has a picture. Walks back across a
 * blank day, and stops at the day already on the scrubber.
 */
export async function newestRainDayWithPicture(
  end: YearMonth,
  now: Date,
  hasPicture: (day: YearMonth) => Promise<boolean> = rainDayHasPicture
): Promise<YearMonth | null> {
  const floor = rainLatestDayStamp();
  let cursor = lastPublishedRainDay(end);
  for (let step = 0; step < RAIN_PICTURE_WALK_DAYS; step++) {
    if (compareDays(cursor, floor) <= 0) return null;
    if (isObservableDay(cursor, now) && (await hasPicture(cursor))) {
      return cursor;
    }
    cursor = lastPublishedRainDay(shiftRainDay(cursor, -1));
  }
  return null;
}

/** Walk a declared domain end back off any month the layer never served. */
function lastPublishedMonth(id: LayerId, ym: YearMonth): YearMonth {
  const layer = LAYERS[id];
  let pin = ym;
  while (isUnpublished(layer, pin) && compareYm(pin, layer.start) > 0) {
    pin = addMonths(pin, -1);
  }
  return pin;
}

/** A day that has not arrived yet is not an observation. Judged in UTC. */
export function isObservableDay(day: YearMonth, now: Date): boolean {
  if (day.day === undefined || day.day < 1) return false;
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  return dayStamp(day) <= today;
}

/**
 * Boot-time entry point: verify each product family's newest published month
 * and pin every dynamic layer to its own family's verified end. Resolves
 * true when any family grew past the compiled-in baseline (the app should
 * rebuild its month range). A family whose check fails — network, timeout,
 * malformed XML, or an answer naming a month that cannot have been observed
 * yet — is pinned to the baseline: conservative, exactly like the old
 * behavior, but now a laggard can no longer ride a leader's extension.
 *
 * `now` is injectable for tests. A client clock set far in the past makes
 * this discard good answers and fall back to the compiled baseline — the
 * same conservative outcome as an unreachable probe, and the direction to
 * fail in: the baseline is a curated, verified month.
 */
const SHARP_WAIT_MS = 8000;

function globeQuality(): string | undefined {
  return (globalThis as { __Q__?: string }).__Q__;
}

/**
 * The probe shares the connection with the first sharp globe photo.
 * Wait until that photo is up. A miss still continues, so a failed
 * upgrade cannot stall the timeline. The layer cards wait the same way.
 */
export function afterSharpPicture(limitMs = SHARP_WAIT_MS): Promise<void> {
  if (globeQuality() !== "prime") return Promise.resolve();
  return new Promise((resolve) => {
    const started = Date.now();
    const tick = (): void => {
      const quality = globeQuality();
      if (quality === "sharp" || Date.now() - started >= limitMs) {
        resolve();
        return;
      }
      setTimeout(tick, 200);
    };
    tick();
  });
}

function hashAltitude(): number | null {
  const hash = (globalThis as { location?: { hash?: string } }).location?.hash;
  if (!hash) return null;
  const alt = Number(new URLSearchParams(hash.replace(/^#/, "")).get("alt"));
  return Number.isFinite(alt) ? alt : null;
}

/**
 * After the sharp photo, a close visit still needs the connection.
 * The probe waits that visit out so it does not start a second photo
 * while the city picture is loading. A default globe view goes on at
 * once: the old six second grace held the live newest month back, and
 * a cold load sat on the compiled pin until that wait ended.
 */
export function afterSharpVisit(limitMs = 25000, graceMs = 0): Promise<void> {
  return afterSharpPicture().then(() => {
    // Node tests have no page. A browser always has location.
    if ((globalThis as { location?: unknown }).location == null) {
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      const started = Date.now();
      let sawClose = false;
      const tick = (): void => {
        const alt = hashAltitude();
        const close = alt != null && alt < 0.1;
        if (close) sawClose = true;
        const elapsed = Date.now() - started;
        // A search right after the photo aims the camera down. Wait
        // through that visit so the probe does not start a second photo.
        if (!sawClose && elapsed < graceMs) {
          setTimeout(tick, 250);
          return;
        }
        if (!close || elapsed >= limitMs) {
          resolve();
          return;
        }
        setTimeout(tick, 250);
      };
      tick();
    });
  });
}

export async function refreshDataLatest(
  now: Date = new Date()
): Promise<boolean> {
  // A newer month restarts the globe photo. Wait until the one already
  // in flight has been shown, and until a street visit is done, or the
  // phone downloads that photo twice while the city picture is loading.
  // A default visit does not add an extra idle wait after the photo.
  await afterSharpVisit();
  const global = DATA_LATEST;
  /** The month this family falls back to, and must beat to move anything. */
  const floorFor = (family: FreshnessFamily): YearMonth =>
    freshnessProbeFrom(family);
  const results = await Promise.allSettled(
    FRESHNESS_FAMILIES.map(async (family) => {
      const res = await fetchWithRetry(
        describeDomainsUrl(family.probe, floorFor(family)),
        {
          retries: 1,
          timeoutMs: 10_000,
        }
      );
      const text = await res.text();
      return { month: parseLatestFromDomains(text), text };
    })
  );
  let grew = false;
  let globalMax = global;
  const rainIndex = FRESHNESS_FAMILIES.findIndex(
    (family) => family.probe === "precip"
  );
  const rainResult = rainIndex >= 0 ? results[rainIndex] : undefined;
  if (rainResult?.status === "fulfilled") {
    const end = parseDomainEndDate(rainResult.value.text);
    if (end && isObservableDay(end, now)) {
      const pictured = await newestRainDayWithPicture(end, now);
      if (pictured && setRainLatestDay(pictured)) grew = true;
    }
  }
  results.forEach((result, i) => {
    const family = FRESHNESS_FAMILIES[i];
    const floor = floorFor(family);
    const answered = result.status === "fulfilled" ? result.value.month : null;
    // Discard rather than clamp: if the declared domain runs past what could
    // have been observed, we don't know which of its months are backed by a
    // granule, so we claim none of them.
    const verified =
      answered && isObservableMonth(answered, now) ? answered : null;
    const pin = verified && compareYm(verified, floor) > 0 ? verified : floor;
    // DescribeDomains can name a month the catalog already knows is empty.
    // Snow water equivalent still advertises September 2025, whose tiles
    // 400, so a boot pin has to walk back to the last served month.
    let familyPin = pin;
    for (const id of family.layers) {
      const layerPin = lastPublishedMonth(id, pin);
      setLayerLatest(id, layerPin);
      if (compareYm(layerPin, familyPin) < 0) familyPin = layerPin;
    }
    if (compareYm(familyPin, floor) > 0) grew = true;
    if (compareYm(familyPin, globalMax) > 0) globalMax = familyPin;
  });
  // The global value stays the world's newest *verified* month (it caps
  // month math for layers outside the families via `latest ?? DATA_LATEST`
  // fallbacks). A lagging family can never move it: its pin sits below the
  // global baseline by construction, and extendDataLatest is forward-only.
  extendDataLatest(globalMax);
  return grew;
}
