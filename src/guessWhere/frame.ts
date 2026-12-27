import { globeLatitude, latLngToVector3, vector3ToLatLng } from "../lib/geo";
import type { LatLon } from "./state";

/** Whole-Earth pullback so a player can see continents before tapping. */
export function guessPullbackDistance(phone: boolean): number {
  // A phone is narrow. Pull back until the disk and a pin both fit.
  return phone ? 5.85 : 3.25;
}

/**
 * Aim between the guess and the answer so both pins stay on the globe.
 * A far miss pulls back far enough for both ends to sit on the disk.
 * A phone aims a little south so close pins sit above the game card.
 */
export function frameReveal(
  guess: LatLon,
  answer: LatLon,
  km: number,
  phone: boolean
): { lat: number; lon: number; distance: number } {
  const mid = midpoint(guess, answer);
  const distance = revealDistance(km, phone, separationDegrees(guess, answer));
  let lat = globeLatitude(mid.lat);
  if (phone) {
    const south = km < 2500 ? 10 : 4;
    lat = Math.max(-70, lat - south);
  }
  return { lat, lon: mid.lon, distance };
}

export function revealDistance(
  km: number,
  phone: boolean,
  separationDeg = 0
): number {
  // A phone is tall and narrow, so a far miss needs extra pullback or the
  // pins sit on the left and right limbs and fall off the screen.
  let floor = phone ? 7.7 : 4.45;
  if (km < 400) floor = phone ? 3.45 : 2.65;
  else if (km < 2500) floor = phone ? 5.1 : 3.5;
  else if (km < 7000) floor = phone ? 6.7 : 4.15;
  const fit = distanceToFitPins(separationDeg, phone);
  const cap = phone ? 8.4 : 6.6;
  return Math.min(cap, Math.max(floor, fit));
}

/** How far apart two places sit on the globe, in degrees. */
export function separationDegrees(a: LatLon, b: LatLon): number {
  const left = latLngToVector3(globeLatitude(a.lat), a.lon, 1);
  const right = latLngToVector3(globeLatitude(b.lat), b.lon, 1);
  const dot = Math.min(1, Math.max(-1, left.dot(right)));
  return (Math.acos(dot) * 180) / Math.PI;
}

/**
 * Camera distance that keeps both pins inside the visible disk, with a
 * little room before the limb.
 */
function distanceToFitPins(separationDeg: number, phone: boolean): number {
  if (!(separationDeg > 0)) return 0;
  const half = separationDeg / 2;
  const margin = phone ? 12 : 10;
  const limb = Math.min(80, half + margin);
  const cosine = Math.cos((limb * Math.PI) / 180);
  if (cosine <= 0.05) return phone ? 8.4 : 6.6;
  return 1 / cosine;
}

export function midpoint(a: LatLon, b: LatLon): LatLon {
  const left = latLngToVector3(globeLatitude(a.lat), a.lon, 1);
  const right = latLngToVector3(globeLatitude(b.lat), b.lon, 1);
  const mid = left.add(right);
  if (mid.lengthSq() < 1e-10) return { lat: a.lat, lon: a.lon };
  return vector3ToLatLng(mid.normalize());
}
