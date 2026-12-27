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
  /**
   * True once that month has arrived, including a gap or a failed load.
   * A blank that has not arrived yet is still unknown.
   */
  settledByMonth?: readonly boolean[];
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

export interface RegionYearWindows {
  early: number[];
  late: number[];
}

/**
 * Years the finished change line compares, taken from the published month
 * list. A year counts only when the record itself holds all twelve months,
 * so a short first year or a year with a missing month stays out.
 */
export function regionComparisonWindows(
  months: readonly YearMonth[]
): RegionYearWindows | null {
  const complete = recordCompleteYears(months);
  if (complete.length < 2) return null;
  const span = complete.length >= 6 ? 3 : complete.length >= 4 ? 2 : 1;
  const early = complete.slice(0, span);
  const late = complete.slice(-span);
  if ((early[early.length - 1] ?? 0) >= (late[0] ?? 0)) return null;
  return { early, late };
}

/**
 * A sentence from the months that have already arrived. Uses only real
 * readings. Once the same early and late years the finished line uses
 * have their readings, this returns that change line. Until then it names
 * the latest real reading and says the earlier years are still loading.
 */
export function regionProgressSentence(input: RegionChangeInput): string {
  const points = readingPoints(input);
  if (points.length === 0) return REGION_CHECKING;
  const windows = knownProgressWindows(input);
  if (windows) {
    // Only the years the finished line compares. A later month that
    // arrived early must not change the takeaway.
    const change = regionChangeSentence(comparisonWindowInput(input, windows));
    if (change !== REGION_TOO_FEW && change !== REGION_NO_READING) {
      return change;
    }
  }
  if (recordIsSettled(input)) {
    const change = regionChangeSentence(input);
    if (change !== REGION_CHECKING) return change;
  }
  const recordNewest = input.months[input.months.length - 1]?.year;
  const latestYearValues = points
    .filter((point) => point.month.year === recordNewest)
    .map((point) => point.value);
  const latestYear = mean(latestYearValues);
  if (latestYear !== null) {
    return `${levelPhrase(input.layerId, latestYear)} Still reading the earlier years.`;
  }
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

function recordCompleteYears(months: readonly YearMonth[]): number[] {
  const byYear = new Map<number, Set<number>>();
  for (const month of months) {
    const rows = byYear.get(month.year);
    if (rows) rows.add(month.month);
    else byYear.set(month.year, new Set([month.month]));
  }
  const annual =
    months.length > 0 && months.every((month) => month.month === 1);
  const complete: number[] = [];
  for (const year of [...byYear.keys()].sort((a, b) => a - b)) {
    const rows = byYear.get(year) ?? new Set<number>();
    if (annual) {
      if (rows.size >= 1) complete.push(year);
      continue;
    }
    if (rows.size >= 12) complete.push(year);
  }
  return complete;
}

function comparisonWindowInput(
  input: RegionChangeInput,
  windows: RegionYearWindows
): RegionChangeInput {
  const keep = new Set([...windows.early, ...windows.late]);
  return {
    ...input,
    values: input.months.map((month, index) =>
      keep.has(month.year) ? (input.values[index] ?? null) : null
    ),
    validFractions: input.validFractions
      ? input.months.map((month, index) =>
          keep.has(month.year) ? (input.validFractions?.[index] ?? null) : null
        )
      : undefined,
    failedByMonth: input.failedByMonth
      ? input.months.map((month, index) =>
          keep.has(month.year) ? input.failedByMonth?.[index] === true : false
        )
      : undefined,
  };
}

function monthHasReading(input: RegionChangeInput, index: number): boolean {
  const month = input.months[index];
  if (!month) return false;
  const raw = input.values[index];
  const fraction = input.validFractions?.[index];
  const failed = input.failedByMonth?.[index] === true;
  const value =
    input.layerId === "precip"
      ? rainAreaValue(raw, fraction, failed)
      : finiteOrNull(raw);
  return value !== null;
}

function monthIsSettled(input: RegionChangeInput, index: number): boolean {
  if (input.settledByMonth?.[index] === true) return true;
  if (input.failedByMonth?.[index] === true) return true;
  return monthHasReading(input, index);
}

function yearStatus(
  input: RegionChangeInput,
  year: number
): "complete" | "impossible" | "unknown" {
  const published = input.months
    .map((month, index) => ({ month, index }))
    .filter((row) => row.month.year === year);
  if (published.length === 0) return "impossible";
  const annual =
    input.months.length > 0 && input.months.every((month) => month.month === 1);
  if (!annual && published.length < 12) return "impossible";
  let missing = false;
  for (const row of published) {
    if (monthHasReading(input, row.index)) continue;
    if (monthIsSettled(input, row.index)) missing = true;
    else return "unknown";
  }
  return missing ? "impossible" : "complete";
}

function spanForCompleteYears(count: number): number {
  if (count >= 6) return 3;
  if (count >= 4) return 2;
  if (count >= 2) return 1;
  return 0;
}

/**
 * Comparison years the finished line will use, once those years are known.
 * A year with a settled gap is skipped, and the next complete year takes
 * its place, so the early takeaway still matches the finished sentence.
 */
function knownProgressWindows(
  input: RegionChangeInput
): RegionYearWindows | null {
  const published = recordCompleteYears(input.months);
  if (published.length < 2) return null;
  const complete: number[] = [];
  let unknown = 0;
  for (const year of published) {
    const status = yearStatus(input, year);
    if (status === "complete") complete.push(year);
    else if (status === "unknown") unknown += 1;
  }
  const minSpan = spanForCompleteYears(complete.length);
  const maxSpan = spanForCompleteYears(complete.length + unknown);
  if (minSpan === 0 || minSpan !== maxSpan) return null;
  const span = minSpan;
  const early: number[] = [];
  for (const year of published) {
    const status = yearStatus(input, year);
    if (status === "unknown") return null;
    if (status !== "complete") continue;
    early.push(year);
    if (early.length === span) break;
  }
  const late: number[] = [];
  for (let i = published.length - 1; i >= 0; i--) {
    const year = published[i];
    if (year === undefined) continue;
    const status = yearStatus(input, year);
    if (status === "unknown") return null;
    if (status !== "complete") continue;
    late.unshift(year);
    if (late.length === span) break;
  }
  if (early.length < span || late.length < span) return null;
  if ((early[early.length - 1] ?? 0) >= (late[0] ?? 0)) return null;
  return { early, late };
}

function recordIsSettled(input: RegionChangeInput): boolean {
  if (!input.settledByMonth) return false;
  for (let index = 0; index < input.months.length; index++) {
    if (!monthIsSettled(input, index)) return false;
  }
  return input.months.length > 0;
}

/**
 * True once every month in the published comparison years has arrived.
 * The close-up hold can end here even if a gap means the takeaway still
 * needs a later year.
 */
export function regionComparisonMonthsSettled(
  input: RegionChangeInput
): boolean {
  const windows = regionComparisonWindows(input.months);
  if (!windows) return recordIsSettled(input);
  const needed = new Set([...windows.early, ...windows.late]);
  for (let index = 0; index < input.months.length; index++) {
    const month = input.months[index];
    if (!month || !needed.has(month.year)) continue;
    if (!monthIsSettled(input, index)) return false;
  }
  return true;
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
