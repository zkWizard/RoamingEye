/**
 * A quiet facade colour. Short buildings lean warm (stone, brick), tall ones
 * lean cool (glass). An OSM colour, when the tile has one, only tints that.
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

const NAMED: Record<string, Rgb> = {
  beige: { r: 0.83, g: 0.76, b: 0.62 },
  white: { r: 0.9, g: 0.89, b: 0.86 },
  gray: { r: 0.62, g: 0.64, b: 0.66 },
  grey: { r: 0.62, g: 0.64, b: 0.66 },
  brown: { r: 0.52, g: 0.4, b: 0.3 },
  red: { r: 0.62, g: 0.32, b: 0.28 },
  yellow: { r: 0.78, g: 0.68, b: 0.38 },
  orange: { r: 0.74, g: 0.46, b: 0.26 },
  blue: { r: 0.42, g: 0.52, b: 0.66 },
  green: { r: 0.4, g: 0.52, b: 0.4 },
  black: { r: 0.32, g: 0.32, b: 0.34 },
  pink: { r: 0.72, g: 0.56, b: 0.58 },
  tan: { r: 0.72, g: 0.62, b: 0.46 },
};

function clamp01(n: number): number {
  return Math.min(0.86, Math.max(0.32, n));
}

function hashUnit(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** `#rgb` or `#rrggbb`. Null when the string is not a hex colour. */
export function parseHexColour(value: string): Rgb | null {
  const hex = value.trim();
  if (!hex.startsWith("#")) return null;
  const body = hex.slice(1);
  if (body.length === 3 && /^[0-9a-fA-F]{3}$/.test(body)) {
    const r = parseInt(body[0] + body[0], 16) / 255;
    const g = parseInt(body[1] + body[1], 16) / 255;
    const b = parseInt(body[2] + body[2], 16) / 255;
    return { r, g, b };
  }
  if (body.length === 6 && /^[0-9a-fA-F]{6}$/.test(body)) {
    return {
      r: parseInt(body.slice(0, 2), 16) / 255,
      g: parseInt(body.slice(2, 4), 16) / 255,
      b: parseInt(body.slice(4, 6), 16) / 255,
    };
  }
  return null;
}

export function parseOsmColour(value: unknown): Rgb | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return null;
  const named = NAMED[trimmed];
  if (named) return named;
  return parseHexColour(trimmed);
}

/**
 * Display-ready sRGB in about 0.32 to 0.86. `seed` is any stable number
 * (a hashed centroid) so neighbours are not identical.
 */
export function buildingTint(
  heightM: number,
  seed: number,
  osmColour: unknown
): Rgb {
  const t = Math.min(1, Math.max(0, (heightM - 10) / 170));
  const warm = hashUnit(seed) - 0.5;
  const cool = hashUnit(seed + 17) - 0.5;
  let r = 0.78 - t * 0.14 + warm * 0.05;
  let g = 0.73 - t * 0.06 + cool * 0.03;
  let b = 0.64 + t * 0.08 - warm * 0.03;
  const osm = parseOsmColour(osmColour);
  if (osm) {
    r = r * 0.8 + osm.r * 0.2;
    g = g * 0.8 + osm.g * 0.2;
    b = b * 0.8 + osm.b * 0.2;
  }
  return { r: clamp01(r), g: clamp01(g), b: clamp01(b) };
}
