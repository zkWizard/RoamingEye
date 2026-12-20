import { sunDirection } from "../../lib/solar";

const DEG = Math.PI / 180;
const EARTH_KM = 6371;

function stationVector(
  lat: number,
  lon: number,
  altKm: number
): { x: number; y: number; z: number } {
  const radius = EARTH_KM + (Number.isFinite(altKm) ? altKm : 408);
  const phi = (90 - lat) * DEG;
  const theta = (lon + 180) * DEG;
  const sinPhi = Math.sin(phi);
  return {
    x: -radius * sinPhi * Math.cos(theta),
    y: radius * Math.cos(phi),
    z: radius * sinPhi * Math.sin(theta),
  };
}

/**
 * True when the station is in sunlight.
 * Night shadow means Earth is blocking the sun, not just that the
 * ground below is dark.
 */
export function stationInSunlight(
  lat: number,
  lon: number,
  altKm: number,
  date: Date
): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return true;
  const pos = stationVector(lat, lon, altKm);
  const sun = sunDirection(date);
  const along = pos.x * sun.x + pos.y * sun.y + pos.z * sun.z;
  if (along >= 0) return true;
  const cx = pos.y * sun.z - pos.z * sun.y;
  const cy = pos.z * sun.x - pos.x * sun.z;
  const cz = pos.x * sun.y - pos.y * sun.x;
  const perp = Math.hypot(cx, cy, cz);
  return perp > EARTH_KM;
}
