import { subsolarPoint, type SubsolarPoint } from "./solar";

/**
 * Major cities used to show sunrise, midday, and sunset on the live globe.
 * Coordinates are city centres. No network.
 */

export interface SunCity {
  name: string;
  lat: number;
  lon: number;
}

export type SunSlot = "sunrise" | "midday" | "sunset";

export interface SunCityPick {
  slot: SunSlot;
  city: SunCity;
  /** Short line for the strip, in everyday words. */
  label: string;
  elevationDeg: number;
}

const DEG = Math.PI / 180;

/** Spread around the planet so one of each light is almost always findable. */
export const SUN_CITIES: readonly SunCity[] = [
  { name: "Tokyo", lat: 35.68, lon: 139.69 },
  { name: "Sydney", lat: -33.87, lon: 151.21 },
  { name: "Beijing", lat: 39.9, lon: 116.41 },
  { name: "Singapore", lat: 1.35, lon: 103.82 },
  { name: "Delhi", lat: 28.61, lon: 77.21 },
  { name: "Dubai", lat: 25.2, lon: 55.27 },
  { name: "Moscow", lat: 55.76, lon: 37.62 },
  { name: "Nairobi", lat: -1.29, lon: 36.82 },
  { name: "Cairo", lat: 30.04, lon: 31.24 },
  { name: "Johannesburg", lat: -26.2, lon: 28.05 },
  { name: "Istanbul", lat: 41.01, lon: 28.98 },
  { name: "Paris", lat: 48.86, lon: 2.35 },
  { name: "London", lat: 51.51, lon: -0.13 },
  { name: "Lagos", lat: 6.52, lon: 3.38 },
  { name: "Sao Paulo", lat: -23.55, lon: -46.63 },
  { name: "Buenos Aires", lat: -34.6, lon: -58.38 },
  { name: "New York", lat: 40.71, lon: -74.01 },
  { name: "Mexico City", lat: 19.43, lon: -99.13 },
  { name: "Los Angeles", lat: 34.05, lon: -118.24 },
  { name: "Honolulu", lat: 21.31, lon: -157.86 },
  { name: "Auckland", lat: -36.85, lon: 174.76 },
  { name: "Seoul", lat: 37.57, lon: 126.98 },
  { name: "Bangkok", lat: 13.76, lon: 100.5 },
  { name: "Chicago", lat: 41.88, lon: -87.63 },
];

function wrapLon(delta: number): number {
  return ((((delta + 180) % 360) + 360) % 360) - 180;
}

/** Solar elevation in degrees. 90 is overhead, 0 is the horizon. */
export function solarElevationDeg(
  lat: number,
  lon: number,
  sun: SubsolarPoint
): number {
  const latR = lat * DEG;
  const sunLat = sun.lat * DEG;
  const dLon = wrapLon(lon - sun.lon) * DEG;
  const cosZ =
    Math.sin(latR) * Math.sin(sunLat) +
    Math.cos(latR) * Math.cos(sunLat) * Math.cos(dLon);
  const clamped = Math.min(1, Math.max(-1, cosZ));
  return Math.asin(clamped) / DEG;
}

/**
 * Hour angle in degrees. Negative is morning, positive is afternoon.
 * The city east of the subsolar meridian has already passed noon.
 */
export function hourAngleDeg(lon: number, sunLon: number): number {
  return wrapLon(lon - sunLon);
}

function slotLabel(slot: SunSlot, city: string, elevationDeg: number): string {
  if (slot === "sunrise") return `Sunrise in ${city}`;
  if (slot === "midday") return `Midday in ${city}`;
  if (elevationDeg < -6) return `Night in ${city}`;
  return `Sunset in ${city}`;
}

function pickClosest(
  cities: readonly SunCity[],
  sun: SubsolarPoint,
  score: (city: SunCity, elevation: number, hour: number) => number,
  taken: ReadonlySet<string>
): { city: SunCity; elevation: number } | null {
  let best: { city: SunCity; elevation: number; score: number } | null = null;
  for (const city of cities) {
    if (taken.has(city.name)) continue;
    const elevation = solarElevationDeg(city.lat, city.lon, sun);
    const hour = hourAngleDeg(city.lon, sun.lon);
    const value = score(city, elevation, hour);
    if (!Number.isFinite(value)) continue;
    if (!best || value < best.score) {
      best = { city, elevation, score: value };
    }
  }
  return best ? { city: best.city, elevation: best.elevation } : null;
}

/**
 * One city near sunrise, one in bright midday, and one near sunset or night.
 * Each city appears once. The list is stable for a given instant.
 */
export function pickSunCities(
  date: Date,
  cities: readonly SunCity[] = SUN_CITIES
): SunCityPick[] {
  const sun = subsolarPoint(date);
  const taken = new Set<string>();
  const picks: SunCityPick[] = [];

  const midday = pickClosest(
    cities,
    sun,
    (_city, elevation) => -elevation,
    taken
  );
  if (midday) {
    taken.add(midday.city.name);
    picks.push({
      slot: "midday",
      city: midday.city,
      label: slotLabel("midday", midday.city.name, midday.elevation),
      elevationDeg: midday.elevation,
    });
  }

  const sunrise = pickClosest(
    cities,
    sun,
    (_city, elevation, hour) => {
      if (hour > 8) return Number.POSITIVE_INFINITY;
      return Math.abs(elevation) + (hour > 0 ? 12 : 0);
    },
    taken
  );
  if (sunrise) {
    taken.add(sunrise.city.name);
    picks.push({
      slot: "sunrise",
      city: sunrise.city,
      label: slotLabel("sunrise", sunrise.city.name, sunrise.elevation),
      elevationDeg: sunrise.elevation,
    });
  }

  const sunset = pickClosest(
    cities,
    sun,
    (_city, elevation, hour) => {
      if (hour < -8) return Number.POSITIVE_INFINITY;
      const nightBias =
        elevation < -6 ? Math.abs(elevation + 12) : Math.abs(elevation);
      return nightBias + (hour < 0 ? 12 : 0);
    },
    taken
  );
  if (sunset) {
    picks.push({
      slot: "sunset",
      city: sunset.city,
      label: slotLabel("sunset", sunset.city.name, sunset.elevation),
      elevationDeg: sunset.elevation,
    });
  }

  const order: SunSlot[] = ["sunrise", "midday", "sunset"];
  return order
    .map((slot) => picks.find((pick) => pick.slot === slot))
    .filter((pick): pick is SunCityPick => pick !== undefined);
}

/**
 * A wide view of the evening line, aimed at a city near sunset so the
 * golden band and the night-side city lights share the frame.
 */
export function terminatorView(
  date: Date,
  distance = 2.05
): {
  lat: number;
  lon: number;
  distance: number;
} {
  const sunset = pickSunCities(date).find((pick) => pick.slot === "sunset");
  if (sunset) {
    return {
      lat: Math.round(sunset.city.lat * 100) / 100,
      lon: Math.round(sunset.city.lon * 100) / 100,
      distance,
    };
  }
  const sun = subsolarPoint(date);
  let lon = sun.lon + 78;
  if (lon > 180) lon -= 360;
  if (lon <= -180) lon += 360;
  const lat = Math.max(-18, Math.min(18, sun.lat * 0.35));
  return {
    lat: Math.round(lat * 100) / 100,
    lon: Math.round(lon * 100) / 100,
    distance: Math.max(distance, 2.2),
  };
}
