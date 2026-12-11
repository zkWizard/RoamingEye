import { previousUtcDay, utcDay } from "./day";
import { POLAR_FEATHER_DEG } from "./polar";

/**
 * The daily mosaic stops where the noon sun is too low. An older day of the
 * same true-colour product still has ice, land, and cloud there. These
 * helpers pick that day. December in the north walks back toward late
 * summer. June in the south walks back toward the previous December.
 */

/** Noon sun elevation the corrected-reflectance mosaic still keeps. */
const MIN_NOON_ELEVATION_DEG = 12;
const DECLINATION_AMP_DEG = 23.44;
const MAX_LOOKBACK_DAYS = 220;
const LOOKBACK_STEP_DAYS = 4;

export function dayOfYear(iso: string): number {
  const parsed = Date.parse(`${iso}T00:00:00.000Z`);
  if (Number.isNaN(parsed)) return 1;
  const year = new Date(parsed).getUTCFullYear();
  const start = Date.UTC(year, 0, 0);
  return Math.round((parsed - start) / 86_400_000);
}

/** Solar declination in degrees. Positive while the north is the lit pole. */
export function solarDeclinationDeg(iso: string): number {
  const rad = ((2 * Math.PI) / 365) * (dayOfYear(iso) - 81);
  return DECLINATION_AMP_DEG * Math.sin(rad);
}

/**
 * Furthest latitude from the equator, 0 to 90, that this day's mosaic
 * still photographs in that hemisphere.
 */
export function litLimitDeg(
  iso: string,
  hemisphere: "north" | "south"
): number {
  const declination = solarDeclinationDeg(iso);
  const summer = hemisphere === "north" ? declination : -declination;
  return clamp(90 - MIN_NOON_ELEVATION_DEG + summer, 0, 90);
}

/**
 * Newest day on or before `iso` whose mosaic reaches `absLat`.
 * Steps a few days at a time, and stops after one winter.
 */
export function archiveDayForLatitude(
  absLat: number,
  iso: string,
  hemisphere: "north" | "south"
): string {
  const need = clamp(Math.abs(absLat), 0, 90);
  const parsed = Date.parse(`${iso}T00:00:00.000Z`);
  const origin = Number.isNaN(parsed) ? Date.now() : parsed;
  let oldest = utcDay(0, origin);
  for (let back = 0; back <= MAX_LOOKBACK_DAYS; back += LOOKBACK_STEP_DAYS) {
    const day = utcDay(0, origin - back * 86_400_000);
    oldest = day;
    if (litLimitDeg(day, hemisphere) + 0.05 >= need) return day;
  }
  return oldest;
}

export interface PolarArchivePlan {
  /** Older than the day on screen, newest first. Empty when the tile is already lit. */
  dates: string[];
}

/**
 * The older true-colour day that can fill polar night in this tile.
 * A tile that stays in daylight needs nothing. Yesterday is not listed:
 * the drape already loads it for glare, and stacks it as the newest fill.
 */
export function polarArchivePlan(
  north: number,
  south: number,
  iso: string
): PolarArchivePlan {
  const dates: string[] = [];
  consider(dates, iso, "north", north);
  consider(dates, iso, "south", -south);
  dates.sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
  return { dates };
}

function consider(
  dates: string[],
  iso: string,
  hemisphere: "north" | "south",
  poleward: number
): void {
  if (!(poleward >= 48)) return;
  const limit = litLimitDeg(iso, hemisphere);
  if (poleward < limit - POLAR_FEATHER_DEG) return;
  const day = archiveDayForLatitude(Math.min(90, poleward), iso, hemisphere);
  if (day === iso || day === previousUtcDay(iso)) return;
  if (!dates.includes(day)) dates.push(day);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
