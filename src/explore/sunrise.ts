/**
 * Where sunrise is crossing right now, from the same solar math the
 * globe already uses. No network.
 */

import { oceanAt } from "../ask/ocean";
import { solarDeclination, subsolarPoint } from "../lib/solar";

const DEG = Math.PI / 180;
/** Official sunrise zenith, refraction included. Same cut as sunset.ts. */
const SUNRISE_ZENITH = 90.833;

interface LandBand {
  name: string;
  south: number;
  north: number;
  west: number;
  east: number;
}

/** Coarse boxes a person would recognise. A country name is not required. */
const BANDS: readonly LandBand[] = [
  { name: "Europe", south: 36, north: 71, west: -10, east: 40 },
  { name: "Africa", south: -35, north: 37, west: -18, east: 52 },
  { name: "the Middle East", south: 12, north: 42, west: 34, east: 63 },
  { name: "India", south: 6, north: 36, west: 68, east: 92 },
  { name: "East Asia", south: 20, north: 50, west: 100, east: 145 },
  { name: "Australia", south: -44, north: -11, west: 112, east: 154 },
  { name: "the Americas", south: -56, north: 72, west: -168, east: -34 },
];

/** Prefer a place a visitor can picture, when the line crosses more than one. */
const PREFER = [
  "Europe",
  "Australia",
  "East Asia",
  "India",
  "the Americas",
  "Africa",
  "the Middle East",
];

const LATITUDES = [52, 45, 30, 15, 0, -15, -30];

export interface SunriseAim {
  lat: number;
  lon: number;
  place: string;
}

function wrapLon(lon: number): number {
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  return Object.is(wrapped, -0) ? 0 : wrapped;
}

function inBand(lat: number, lon: number, band: LandBand): boolean {
  if (lat < band.south || lat > band.north) return false;
  const east = wrapLon(lon);
  if (band.west <= band.east) return east >= band.west && east <= band.east;
  return east >= band.west || east <= band.east;
}

/**
 * Longitude where the sun is rising at `lat`, or null on a polar day
 * or a polar night. West of the subsolar point.
 */
export function sunriseLongitude(lat: number, date: Date): number | null {
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) return null;
  const declination = solarDeclination(date) * DEG;
  const latitude = lat * DEG;
  const cosHour =
    Math.cos(SUNRISE_ZENITH * DEG) /
      (Math.cos(latitude) * Math.cos(declination)) -
    Math.tan(latitude) * Math.tan(declination);
  if (cosHour < -1 || cosHour > 1) return null;
  const hour = Math.acos(cosHour) / DEG;
  return wrapLon(subsolarPoint(date).lon - hour);
}

function oceanPhrase(lat: number, lon: number): string {
  const ocean = oceanAt(lat, lon);
  if (ocean === "Atlantic Ocean") return "the Atlantic";
  if (ocean === "Pacific Ocean") return "the Pacific";
  if (ocean === "Indian Ocean") return "the Indian Ocean";
  if (ocean === "Arctic Ocean") return "the Arctic";
  if (ocean === "Southern Ocean") return "the Southern Ocean";
  return "the ocean";
}

/** A point on this morning's sunrise line, named for the land it crosses. */
export function sunriseAim(date: Date): SunriseAim | null {
  const hits: { lat: number; lon: number; place: string; rank: number }[] = [];
  for (const lat of LATITUDES) {
    const lon = sunriseLongitude(lat, date);
    if (lon === null) continue;
    for (const band of BANDS) {
      if (!inBand(lat, lon, band)) continue;
      const rank = PREFER.indexOf(band.name);
      hits.push({
        lat,
        lon,
        place: band.name,
        rank: rank < 0 ? PREFER.length : rank,
      });
    }
  }
  hits.sort(
    (a, b) => a.rank - b.rank || Math.abs(a.lat - 40) - Math.abs(b.lat - 40)
  );
  const best = hits[0];
  if (best) return { lat: best.lat, lon: best.lon, place: best.place };
  for (const lat of LATITUDES) {
    const lon = sunriseLongitude(lat, date);
    if (lon === null) continue;
    return { lat, lon, place: oceanPhrase(lat, lon) };
  }
  return null;
}
