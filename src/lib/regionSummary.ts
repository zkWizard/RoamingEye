import type { Bounds } from "./imagery";
import type { LayerId, YearMonth } from "./timeline";
import { plainLayerName } from "./plainLanguage";

/** Mean Earth radius used for everyday area copy. */
export const REGION_EARTH_RADIUS_KM = 6371;

/** Square kilometers in one square mile. */
export const SQ_KM_PER_SQ_MILE = 1.609344 * 1.609344;

export const REGION_CHECKING = "Checking how this area changed over time.";
export const REGION_NO_READING = "This map has no reading for that area.";
export const REGION_LOAD_FAILED =
  "Could not load the history for this area. Check the connection and try again.";
export const REGION_TOO_FEW =
  "Only a few months have a reading here, so a change over time is not clear.";

const MIN_MONTHS_FOR_CHANGE = 6;
const MIN_SHARED_MONTHS = 3;

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/**
 * Area of a lat/lon box on a sphere, in square kilometers.
 * Longitude width uses the short span, including a box that crosses
 * the date line with east greater than 180.
 */
export function boundsAreaKm2(bounds: Bounds): number {
  const south = clampLat(bounds.south);
  const north = clampLat(bounds.north);
  const lonSpan = longitudeSpan(bounds.west, bounds.east);
  if (!(north > south) || !(lonSpan > 0)) return 0;
  const dLon = (lonSpan * Math.PI) / 180;
  const lat1 = (south * Math.PI) / 180;
  const lat2 = (north * Math.PI) / 180;
  return (
    REGION_EARTH_RADIUS_KM *
    REGION_EARTH_RADIUS_KM *
    dLon *
    Math.abs(Math.sin(lat2) - Math.sin(lat1))
  );
}

export function boundsAreaSqMiles(bounds: Bounds): number {
  return boundsAreaKm2(bounds) / SQ_KM_PER_SQ_MILE;
}

/** "About 55,000 sq mi (142,000 km²)." */
export function formatRegionSize(bounds: Bounds): string {
  const km2 = boundsAreaKm2(bounds);
  const miles = km2 / SQ_KM_PER_SQ_MILE;
  if (!(km2 > 0) || !Number.isFinite(km2)) {
    return "This area is too small to measure.";
  }
  return `About ${formatRoundedArea(miles)} sq mi (${formatRoundedArea(km2)} km²).`;
}

export interface RegionChangeInput {
  layerId: LayerId;
  months: readonly YearMonth[];
  /** Physical values, one per month. Null is a month with no reading. */
  values: readonly (number | null)[];
  /**
   * Share of the sampled area that held a reading. Rain uses this so clear
   * pixels under 0.1 mm/hr count as dry, not as missing.
   */
  validFractions?: readonly (number | null)[];
  /** True when that month failed to load, so a blank is not treated as dry. */
  failedByMonth?: readonly boolean[];
}

interface Point {
  month: YearMonth;
  value: number;
}

interface Comparison {
  early: number;
  late: number;
  earlyLabel: string;
  lateLabel: string;
}

/**
 * One honest sentence about the active layer in this area and how it
 * changed. Built only from the sampled months. Missing data stays missing.
 * Early and late windows use whole years, or the same calendar months.
 */
export function regionChangeSentence(input: RegionChangeInput): string {
  const layerId = input.layerId;
  if (layerId === "terrain") {
    return "This map shows the shape of the land. It does not change over time.";
  }
  if (layerId === "landcover") {
    return "This map shows what covers the land. It is a yearly picture, so there is no simple up or down reading.";
  }
  if (layerId === "water") {
    return "This map shows surface water for one day. There is no simple change line for it.";
  }

  const points = readingPoints(input);
  if (points.length === 0) return REGION_NO_READING;
  if (points.length < MIN_MONTHS_FOR_CHANGE) return REGION_TOO_FEW;

  const comparison = compareLikeWithLike(points);
  if (!comparison) return REGION_TOO_FEW;

  const now = levelPhrase(layerId, comparison.late);
  const change = changePhrase(
    layerId,
    comparison.late - comparison.early,
    comparison.earlyLabel,
    comparison.lateLabel
  );
  return `${now} ${change}`;
}

/**
 * A sentence from the months that have already arrived. Uses only real
 * readings. Sampling walks January first inside the newest year, so the
 * line uses that year's settled readings, not whichever month landed
 * first. The full change line waits for the finished sample.
 */
export function regionProgressSentence(input: RegionChangeInput): string {
  const points = readingPoints(input);
  if (points.length === 0) return REGION_CHECKING;
  let newestYear = points[0]?.month.year ?? 0;
  for (const point of points) {
    if (point.month.year > newestYear) newestYear = point.month.year;
  }
  const yearValues = points
    .filter((point) => point.month.year === newestYear)
    .map((point) => point.value);
  const latest = mean(yearValues);
  if (latest === null) return REGION_CHECKING;
  return `${levelPhrase(input.layerId, latest)} Still reading the earlier years.`;
}

export function regionLayerLead(layerId: LayerId): string {
  return plainLayerName(layerId);
}

function readingPoints(input: RegionChangeInput): Point[] {
  const points: Point[] = [];
  const count = Math.min(input.months.length, input.values.length);
  for (let i = 0; i < count; i++) {
    const month = input.months[i];
    const raw = input.values[i];
    const fraction = input.validFractions?.[i];
    const failed = input.failedByMonth?.[i] === true;
    const value =
      input.layerId === "precip"
        ? rainAreaValue(raw, fraction, failed)
        : finiteOrNull(raw);
    if (value === null) continue;
    points.push({ month, value });
  }
  return points;
}

/**
 * Rain under 0.1 mm/hr is left clear, so a mean of only the rainy pixels
 * can call a mostly dry area wet. Count the clear share as dry.
 */
function rainAreaValue(
  raw: number | null | undefined,
  fraction: number | null | undefined,
  failed: boolean
): number | null {
  if (failed) return null;
  const share =
    fraction === null || fraction === undefined || !Number.isFinite(fraction)
      ? null
      : Math.min(1, Math.max(0, fraction));
  const rainy = finiteOrNull(raw);
  if (rainy === null) {
    if (share === null) return null;
    return 0;
  }
  if (share === null) return rainy;
  return rainy * share;
}

function compareLikeWithLike(points: readonly Point[]): Comparison | null {
  return wholeYearComparison(points) ?? sameMonthComparison(points);
}

function wholeYearComparison(points: readonly Point[]): Comparison | null {
  const byYear = groupByYear(points);
  const annual = points.every((point) => point.month.month === 1);
  const complete: number[] = [];
  for (const year of [...byYear.keys()].sort((a, b) => a - b)) {
    const rows = byYear.get(year) ?? [];
    if (annual) {
      if (rows.length >= 1) complete.push(year);
      continue;
    }
    const months = new Set(rows.map((row) => row.month.month));
    if (months.size >= 12) complete.push(year);
  }
  if (complete.length < 2) return null;
  const span = complete.length >= 6 ? 3 : complete.length >= 4 ? 2 : 1;
  const earlyYears = complete.slice(0, span);
  const lateYears = complete.slice(-span);
  if (earlyYears[earlyYears.length - 1] >= lateYears[0]) return null;
  const early = meanYears(byYear, earlyYears);
  const late = meanYears(byYear, lateYears);
  if (early === null || late === null) return null;
  return {
    early,
    late,
    earlyLabel: yearLabel(earlyYears),
    lateLabel: yearLabel(lateYears),
  };
}

function sameMonthComparison(points: readonly Point[]): Comparison | null {
  const lateYear = points[points.length - 1].month.year;
  const earlyYear = points[0].month.year;
  if (lateYear === earlyYear) return null;

  const lateRows = points.filter((point) => point.month.year === lateYear);
  const earlyRows = points.filter((point) => point.month.year === earlyYear);
  const lateMonths = new Set(lateRows.map((point) => point.month.month));
  const earlyMonths = new Set(earlyRows.map((point) => point.month.month));
  const shared = [...lateMonths]
    .filter((month) => earlyMonths.has(month))
    .sort((a, b) => a - b);
  if (shared.length < MIN_SHARED_MONTHS) return null;

  const early = mean(
    earlyRows
      .filter((point) => shared.includes(point.month.month))
      .map((point) => point.value)
  );
  const late = mean(
    lateRows
      .filter((point) => shared.includes(point.month.month))
      .map((point) => point.value)
  );
  if (early === null || late === null) return null;
  return {
    early,
    late,
    earlyLabel: monthSpanLabel(shared, earlyYear),
    lateLabel: monthSpanLabel(shared, lateYear),
  };
}

function groupByYear(points: readonly Point[]): Map<number, Point[]> {
  const byYear = new Map<number, Point[]>();
  for (const point of points) {
    const rows = byYear.get(point.month.year);
    if (rows) rows.push(point);
    else byYear.set(point.month.year, [point]);
  }
  return byYear;
}

function meanYears(
  byYear: Map<number, Point[]>,
  years: readonly number[]
): number | null {
  const values: number[] = [];
  for (const year of years) {
    const rows = byYear.get(year) ?? [];
    for (const row of rows) values.push(row.value);
  }
  return mean(values);
}

function yearLabel(years: readonly number[]): string {
  const first = years[0];
  const last = years[years.length - 1];
  if (first === undefined || last === undefined) return "";
  return first === last ? String(first) : `${first} to ${last}`;
}

function monthSpanLabel(months: readonly number[], year: number): string {
  const first = months[0];
  const last = months[months.length - 1];
  if (first === undefined || last === undefined) return String(year);
  if (first === last) return `${MONTH_NAMES[first - 1]} ${year}`;
  return `${MONTH_NAMES[first - 1]} to ${MONTH_NAMES[last - 1]} ${year}`;
}

function finiteOrNull(value: number | null | undefined): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return null;
  }
  return value;
}

function mean(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  let sum = 0;
  for (const value of values) sum += value;
  return sum / values.length;
}

function levelPhrase(layerId: LayerId, value: number): string {
  if (layerId === "ndvi" || layerId === "evi") {
    if (value >= 0.66) return "This area is lush green.";
    if (value >= 0.34) return "This area has some plants.";
    return "This area has sparse plants.";
  }
  if (layerId === "lst") {
    return `The ground here is about ${celsiusText(value, true)}.`;
  }
  if (layerId === "airtemp") {
    return `The air here is about ${celsiusText(value, true)}.`;
  }
  if (layerId === "sst") {
    return `The ocean here is about ${celsiusText(value, false)}.`;
  }
  if (layerId === "precip") {
    if (value < 0.2) return "The days checked here were mostly dry.";
    if (value < 1) return "The days checked here had light rain or snow.";
    return "The days checked here had heavier rain or snow.";
  }
  if (layerId === "soil") {
    if (value < 15) return "The ground here is dry.";
    if (value < 30) return "The ground here is damp.";
    return "The ground here is wet.";
  }
  if (layerId === "snow") {
    if (value < 10) return "This area has little snow cover.";
    if (value < 50) return "This area has some snow cover.";
    return "This area has a lot of snow cover.";
  }
  if (layerId === "swe") {
    if (value < 10) return "The snow here holds little water.";
    return "The snow here holds a fair amount of water.";
  }
  if (layerId === "aerosol") {
    if (value < 0.2) return "The air here is mostly clear.";
    if (value < 0.45) return "The air here is hazy.";
    return "The air here is thick with smoke or dust.";
  }
  if (layerId === "nightlights") {
    if (value < 0.2) return "This area is mostly dark at night.";
    if (value < 0.55) return "This area has some night lights.";
    return "This area is bright at night.";
  }
  return `This map has a reading for ${plainLayerName(layerId).toLowerCase()}.`;
}

function changePhrase(
  layerId: LayerId,
  delta: number,
  earlyLabel: string,
  lateLabel: string
): string {
  const threshold = changeThreshold(layerId);
  if (Math.abs(delta) < threshold) {
    return steadyPhrase(layerId, earlyLabel, lateLabel);
  }
  const rose = delta > 0;
  if (layerId === "ndvi" || layerId === "evi") {
    return rose
      ? `It is greener in ${lateLabel} than it was in ${earlyLabel}.`
      : `It is less green in ${lateLabel} than it was in ${earlyLabel}.`;
  }
  if (layerId === "lst" || layerId === "airtemp" || layerId === "sst") {
    return rose
      ? `It is warmer in ${lateLabel} than it was in ${earlyLabel}.`
      : `It is cooler in ${lateLabel} than it was in ${earlyLabel}.`;
  }
  if (layerId === "precip") {
    return rose
      ? `The days checked in ${lateLabel} are wetter than those in ${earlyLabel}.`
      : `The days checked in ${lateLabel} are drier than those in ${earlyLabel}.`;
  }
  if (layerId === "soil") {
    return rose
      ? `The ground is wetter in ${lateLabel} than it was in ${earlyLabel}.`
      : `The ground is drier in ${lateLabel} than it was in ${earlyLabel}.`;
  }
  if (layerId === "snow") {
    return rose
      ? `There is more snow in ${lateLabel} than there was in ${earlyLabel}.`
      : `There is less snow in ${lateLabel} than there was in ${earlyLabel}.`;
  }
  if (layerId === "swe") {
    return rose
      ? `The snow holds more water in ${lateLabel} than it did in ${earlyLabel}.`
      : `The snow holds less water in ${lateLabel} than it did in ${earlyLabel}.`;
  }
  if (layerId === "aerosol") {
    return rose
      ? `The air is hazier in ${lateLabel} than it was in ${earlyLabel}.`
      : `The air is clearer in ${lateLabel} than it was in ${earlyLabel}.`;
  }
  if (layerId === "nightlights") {
    return rose
      ? `It is brighter at night in ${lateLabel} than it was in ${earlyLabel}.`
      : `It is darker at night in ${lateLabel} than it was in ${earlyLabel}.`;
  }
  return rose
    ? `The readings in ${lateLabel} are higher than those in ${earlyLabel}.`
    : `The readings in ${lateLabel} are lower than those in ${earlyLabel}.`;
}

function steadyPhrase(
  layerId: LayerId,
  earlyLabel: string,
  lateLabel: string
): string {
  if (layerId === "ndvi" || layerId === "evi") {
    return `It is about as green in ${lateLabel} as it was in ${earlyLabel}.`;
  }
  if (layerId === "lst" || layerId === "airtemp" || layerId === "sst") {
    return `It is about as warm in ${lateLabel} as it was in ${earlyLabel}.`;
  }
  if (layerId === "precip") {
    return `The days checked in ${lateLabel} look about as wet as those in ${earlyLabel}.`;
  }
  if (layerId === "soil") {
    return `The ground is about as wet in ${lateLabel} as it was in ${earlyLabel}.`;
  }
  if (layerId === "snow" || layerId === "swe") {
    return `The snow in ${lateLabel} looks about the same as in ${earlyLabel}.`;
  }
  if (layerId === "aerosol") {
    return `The air is about as clear in ${lateLabel} as it was in ${earlyLabel}.`;
  }
  if (layerId === "nightlights") {
    return `The night lights in ${lateLabel} look about the same as in ${earlyLabel}.`;
  }
  return `The readings in ${lateLabel} look about the same as those in ${earlyLabel}.`;
}

function changeThreshold(layerId: LayerId): number {
  if (layerId === "ndvi" || layerId === "evi") return 0.03;
  if (layerId === "lst" || layerId === "airtemp") return 0.4;
  if (layerId === "sst") return 0.3;
  if (layerId === "precip") return 0.08;
  if (layerId === "soil") return 1.2;
  if (layerId === "snow") return 4;
  if (layerId === "swe") return 4;
  if (layerId === "aerosol") return 0.03;
  if (layerId === "nightlights") return 0.04;
  return 0.05;
}

function celsiusText(value: number, kelvin: boolean): string {
  const celsius = kelvin ? value - 273.15 : value;
  const rounded = Math.round(celsius);
  return `${rounded} °C`;
}

function formatRoundedArea(value: number): string {
  return roundArea(value).toLocaleString("en-US");
}

/** Everyday rounding: thousands for a large area, tighter for a small one. */
function roundArea(value: number): number {
  if (value >= 10_000) return Math.round(value / 1000) * 1000;
  if (value >= 1000) return Math.round(value / 100) * 100;
  if (value >= 100) return Math.round(value / 10) * 10;
  if (value >= 10) return Math.round(value);
  return Math.round(value * 10) / 10;
}

function longitudeSpan(west: number, east: number): number {
  if (!Number.isFinite(west) || !Number.isFinite(east)) return 0;
  let span = east - west;
  if (span < 0) span += 360;
  if (span > 180 && east <= 180 && west >= -180) span = 360 - span;
  return span;
}

function clampLat(lat: number): number {
  if (!Number.isFinite(lat)) return 0;
  return Math.min(90, Math.max(-90, lat));
}
