/**
 * Aurora oval geometry. Pure math, no Three.js and no DOM.
 * The oval sits around the magnetic poles and grows toward the equator
 * as activity rises.
 */

export interface MagneticPole {
  lat: number;
  lon: number;
}

export interface OvalBand {
  /** Magnetic latitude of the poleward edge, degrees. */
  poleward: number;
  /** Magnetic latitude of the brightest ring, degrees. */
  peak: number;
  /** Magnetic latitude of the equatorward edge, degrees. */
  equatorward: number;
  /** 0 to 1 glow strength. */
  brightness: number;
}

export interface LatLon {
  lat: number;
  lon: number;
}

/** Dipole poles used for the oval. Close enough for a globe view. */
export const NORTH_MAGNETIC_POLE: MagneticPole = { lat: 80.7, lon: -72.7 };
export const SOUTH_MAGNETIC_POLE: MagneticPole = { lat: -80.7, lon: 107.3 };

/** Preview storm used by the Strong storm toggle. */
export const STRONG_STORM_KP = 8;

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export function clampKp(kp: number): number {
  if (!Number.isFinite(kp)) return 0;
  return Math.min(9, Math.max(0, kp));
}

/**
 * Oval edges in magnetic latitude. Higher activity pushes the bright
 * ring toward the equator and makes the glow stronger.
 */
export function ovalBand(kp: number): OvalBand {
  const k = clampKp(kp);
  const equatorward = 66.8 - 2.05 * k;
  const width = 7.4 + 0.35 * k;
  const poleward = Math.min(78.5, equatorward + width);
  const peak = (poleward + equatorward) / 2;
  const brightness = 0.38 + (k / 9) * 0.62;
  return { poleward, peak, equatorward, brightness };
}

/** Unit vector on the same globe the camera uses. North pole is +Y. */
export function latLonToUnit(
  latDeg: number,
  lonDeg: number
): {
  x: number;
  y: number;
  z: number;
} {
  const phi = (90 - latDeg) * DEG2RAD;
  const theta = (lonDeg + 180) * DEG2RAD;
  return {
    x: -Math.sin(phi) * Math.cos(theta),
    y: Math.cos(phi),
    z: Math.sin(phi) * Math.sin(theta),
  };
}

export function magneticLatitude(
  latDeg: number,
  lonDeg: number,
  pole: MagneticPole
): number {
  const point = latLonToUnit(latDeg, lonDeg);
  const axis = latLonToUnit(pole.lat, pole.lon);
  const dot = Math.min(
    1,
    Math.max(-1, point.x * axis.x + point.y * axis.y + point.z * axis.z)
  );
  return Math.asin(dot) * RAD2DEG;
}

/**
 * How far the oval reaches toward the equator in geographic latitude,
 * sampled around the magnetic pole. Used by tests and the forecast.
 */
export function equatorwardGeographicLat(
  kp: number,
  hemisphere: "north" | "south"
): number {
  const band = ovalBand(kp);
  const pole =
    hemisphere === "north" ? NORTH_MAGNETIC_POLE : SOUTH_MAGNETIC_POLE;
  let reach = hemisphere === "north" ? 90 : -90;
  for (let lon = -180; lon < 180; lon += 5) {
    const sample = geographicAtMagneticLat(band.equatorward, lon, pole);
    if (hemisphere === "north") reach = Math.min(reach, sample.lat);
    else reach = Math.max(reach, sample.lat);
  }
  return reach;
}

/** A geographic point at a chosen magnetic latitude and longitude guess. */
export function geographicAtMagneticLat(
  magLat: number,
  lonDeg: number,
  pole: MagneticPole
): LatLon {
  const colat = (90 - magLat) * DEG2RAD;
  const poleVec = latLonToUnit(pole.lat, pole.lon);
  // Build a local east/north frame around the magnetic pole.
  const poleLon = pole.lon * DEG2RAD;
  const east = {
    x: -Math.sin(poleLon + Math.PI),
    y: 0,
    z: Math.cos(poleLon + Math.PI),
  };
  const north = {
    x: poleVec.y * east.z - poleVec.z * east.y,
    y: poleVec.z * east.x - poleVec.x * east.z,
    z: poleVec.x * east.y - poleVec.y * east.x,
  };
  const bearing = (lonDeg + 180) * DEG2RAD;
  const radial = {
    x: north.x * Math.cos(bearing) + east.x * Math.sin(bearing),
    y: north.y * Math.cos(bearing) + east.y * Math.sin(bearing),
    z: north.z * Math.cos(bearing) + east.z * Math.sin(bearing),
  };
  const x = poleVec.x * Math.cos(colat) + radial.x * Math.sin(colat);
  const y = poleVec.y * Math.cos(colat) + radial.y * Math.sin(colat);
  const z = poleVec.z * Math.cos(colat) + radial.z * Math.sin(colat);
  const lat = Math.atan2(y, Math.hypot(x, z)) * RAD2DEG;
  const lon =
    ((((Math.atan2(z, -x) * RAD2DEG - 180 + 180) % 360) + 360) % 360) - 180;
  return { lat, lon };
}

/** Sample points along the bright ring, for tests and markers. */
export function ovalRing(
  kp: number,
  hemisphere: "north" | "south",
  steps = 72
): LatLon[] {
  const band = ovalBand(kp);
  const pole =
    hemisphere === "north" ? NORTH_MAGNETIC_POLE : SOUTH_MAGNETIC_POLE;
  const ring: LatLon[] = [];
  for (let i = 0; i < steps; i += 1) {
    const lon = -180 + (360 * i) / steps;
    ring.push(geographicAtMagneticLat(band.peak, lon, pole));
  }
  return ring;
}
