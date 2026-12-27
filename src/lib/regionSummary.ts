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
const WINDOW = 36;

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

/** "About 1,240 square miles and 3,210 square kilometers." */
export function formatRegionSize(bounds: Bounds): string {
  const km2 = boundsAreaKm2(bounds);
  const miles = km2 / SQ_KM_PER_SQ_MILE;
  if (!(km2 > 0) || !Number.isFinite(km2)) {
    return "This area is too small to measure.";
  }
  return `About ${formatAreaNumber(miles)} square miles and ${formatAreaNumber(km2)} square kilometers.`;
}

export interface RegionChangeInput {
  layerId: LayerId;
  months: readonly YearMonth[];
  /** Physical values, one per month. Null is a month with no reading. */
  values: readonly (number | null)[];
}

/**
 * One honest sentence about the active layer in this area and how it
 * changed. Built only from the sampled months. Missing data stays missing.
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

  const points = validPoints(input.months, input.values);
  if (points.length === 0) return REGION_NO_READING;
  if (points.length < MIN_MONTHS_FOR_CHANGE) return REGION_TOO_FEW;

  const window = Math.min(WINDOW, Math.max(1, Math.floor(points.length / 3)));
  const early = mean(points.slice(0, window).map((point) => point.value));
  const late = mean(points.slice(-window).map((point) => point.value));
  if (early === null || late === null) return REGION_NO_READING;

  const startYear = points[0].month.year;
  const endYear = points[points.length - 1].month.year;
  const now = levelPhrase(layerId, late);
  const change = changePhrase(layerId, late - early);
  if (startYear === endYear) {
    return `${now} ${change} across ${startYear}.`;
  }
  return `${now} ${change} from ${startYear} to ${endYear}.`;
}

export function regionLayerLead(layerId: LayerId): string {
  return plainLayerName(layerId);
}

function validPoints(
  months: readonly YearMonth[],
  values: readonly (number | null)[]
): { month: YearMonth; value: number }[] {
  const points: { month: YearMonth; value: number }[] = [];
  const count = Math.min(months.length, values.length);
  for (let i = 0; i < count; i++) {
    const value = values[i];
    if (value === null || value === undefined || !Number.isFinite(value)) {
      continue;
    }
    points.push({ month: months[i], value });
  }
  return points;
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

function changePhrase(layerId: LayerId, delta: number): string {
  const threshold = changeThreshold(layerId);
  if (Math.abs(delta) < threshold) {
    return steadyPhrase(layerId);
  }
  const rose = delta > 0;
  if (layerId === "ndvi" || layerId === "evi") {
    return rose
      ? "It is greener now than in the early years"
      : "It is less green now than in the early years";
  }
  if (layerId === "lst" || layerId === "airtemp" || layerId === "sst") {
    return rose
      ? "It is warmer now than in the early years"
      : "It is cooler now than in the early years";
  }
  if (layerId === "precip") {
    return rose
      ? "The later days are wetter than the early ones"
      : "The later days are drier than the early ones";
  }
  if (layerId === "soil") {
    return rose
      ? "The ground is wetter now than in the early years"
      : "The ground is drier now than in the early years";
  }
  if (layerId === "snow") {
    return rose
      ? "There is more snow now than in the early years"
      : "There is less snow now than in the early years";
  }
  if (layerId === "swe") {
    return rose
      ? "The snow holds more water now than in the early years"
      : "The snow holds less water now than in the early years";
  }
  if (layerId === "aerosol") {
    return rose
      ? "The air is hazier now than in the early years"
      : "The air is clearer now than in the early years";
  }
  if (layerId === "nightlights") {
    return rose
      ? "It is brighter at night now than in the earlier picture"
      : "It is darker at night now than in the earlier picture";
  }
  return rose
    ? "The later readings are higher than the early ones"
    : "The later readings are lower than the early ones";
}

function steadyPhrase(layerId: LayerId): string {
  if (layerId === "ndvi" || layerId === "evi") {
    return "It is about as green now as in the early years";
  }
  if (layerId === "lst" || layerId === "airtemp" || layerId === "sst") {
    return "It is about as warm now as in the early years";
  }
  if (layerId === "precip") {
    return "The later days look about as wet as the early ones";
  }
  if (layerId === "soil") {
    return "The ground is about as wet now as in the early years";
  }
  if (layerId === "snow" || layerId === "swe") {
    return "The snow looks about the same as in the early years";
  }
  if (layerId === "aerosol") {
    return "The air is about as clear now as in the early years";
  }
  if (layerId === "nightlights") {
    return "The night lights look about the same as in the earlier picture";
  }
  return "The later readings look about the same as the early ones";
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

function formatAreaNumber(value: number): string {
  if (value < 10) {
    const rounded = Math.round(value * 10) / 10;
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  }
  return Math.round(value).toLocaleString("en-US");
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
