/**
 * Major populated places from Natural Earth (public domain), slimmed into
 * public/data/cities.json by scripts/prepare-data.mjs.
 *
 * Pure, render-free parsing and formatting (see cities.test.ts); the overlay
 * in overlays/CitiesOverlay.ts renders what this module extracts.
 */

export interface City {
  name: string;
  lat: number;
  lon: number;
  country: string | null;
  /** Population estimate, when Natural Earth carries one. */
  pop: number | null;
  capital: boolean;
}

/**
 * Parse the slimmed city list, dropping malformed entries rather than
 * throwing — a partially usable file still renders.
 */
/** Number() that cannot throw: exotic values (null-prototype objects,
 * symbols) read as NaN instead of a TypeError — found by the fuzz suite. */
const toNumber = (v: unknown): number =>
  typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;

export function parseCityList(json: unknown): City[] {
  if (!Array.isArray(json)) return [];

  const out: City[] = [];
  for (const entry of json as Record<string, unknown>[]) {
    if (typeof entry !== "object" || entry === null) continue;
    const name = entry.name;
    const lat = toNumber(entry.lat);
    const lon = toNumber(entry.lon);
    if (
      typeof name !== "string" ||
      name.length === 0 ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      Math.abs(lat) > 90 ||
      Math.abs(lon) > 180
    ) {
      continue;
    }
    out.push({
      name,
      lat,
      lon,
      country: typeof entry.country === "string" ? entry.country : null,
      pop: Number.isFinite(entry.pop) ? (entry.pop as number) : null,
      capital: entry.capital === true,
    });
  }
  return out;
}

/** Tooltip text for a hovered city dot, e.g. "Tokyo · Japan". */
export function cityHoverLabel(city: City): string {
  return city.country ? `${city.name} · ${city.country}` : city.name;
}

/** How many cities get a name label at close zoom (the biggest N by population). */
export const LABEL_COUNT = 30;

export interface CityLabelBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

function boxesOverlap(a: CityLabelBox, b: CityLabelBox, gap: number): boolean {
  return !(
    a.x + a.width + gap <= b.x ||
    b.x + b.width + gap <= a.x ||
    a.y + a.height + gap <= b.y ||
    b.y + b.height + gap <= a.y
  );
}

/**
 * Which names stay on screen. Earlier boxes win, and the city list is
 * already biggest-first, so a smaller name that would sit on a larger
 * one is dropped.
 */
export function cityLabelsToKeep(
  boxes: readonly CityLabelBox[],
  gap = 6
): boolean[] {
  const keep = new Array<boolean>(boxes.length).fill(false);
  const placed: CityLabelBox[] = [];
  boxes.forEach((box, index) => {
    if (placed.some((other) => boxesOverlap(box, other, gap))) return;
    keep[index] = true;
    placed.push(box);
  });
  return keep;
}

/**
 * Opacity for the city-name labels at a camera distance (globe radius 1):
 * fully visible when close, gone when zoomed out, a linear fade between —
 * so the globe never becomes label soup from orbit.
 */
export function labelOpacity(
  cameraDistance: number,
  near = 1.7,
  far = 2.15
): number {
  if (cameraDistance >= far) return 0;
  if (cameraDistance <= near) return 1;
  return (far - cameraDistance) / (far - near);
}

/**
 * When the view tilts, boost label opacity so names stay readable against
 * oblique terrain and building faces.
 */
export function labelTiltBoost(pitchDeg: number): number {
  if (pitchDeg < 5) return 1;
  const t = Math.min(1, (pitchDeg - 5) / 50);
  return 1 + t * 0.35;
}

/**
 * City names stay fully visible at a search landing (about 100 m/px) and
 * fade only once neighbourhood labels are at full strength. `metresPerPixel`
 * is the ground resolution. 1 keeps the city name, 0 hands the map to the
 * closer labels.
 */
export function cityNameHandoff(metresPerPixel: number): number {
  if (!(metresPerPixel > 0)) return 1;
  // Neighbourhood names reach full strength at 70 m/px. A searched city
  // lands nearer 100, so the name stays put until then and is gone by 35,
  // before street labels fill a close view.
  const full = 70;
  const gone = 35;
  if (metresPerPixel >= full) return 1;
  if (metresPerPixel <= gone) return 0;
  return (metresPerPixel - gone) / (full - gone);
}
