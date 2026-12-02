/**
 * A few large place names drawn on data layers.
 *
 * Country names and positions come from the Natural Earth country file the
 * borders overlay already loads. Ocean names are a short built-in list of
 * the five oceans, not a downloaded feed. The overlay turns the picks into
 * sprites so a PNG and a recorded tour include them.
 */

export interface AtlasPlace {
  name: string;
  lat: number;
  lon: number;
  kind: "country" | "ocean";
}

/**
 * Natural Earth `NAME` to the words on the globe. Only large countries, so
 * a hemisphere never becomes a pile of labels.
 */
const COUNTRY_LABELS: Record<string, string> = {
  Canada: "Canada",
  "United States of America": "United States",
  Mexico: "Mexico",
  Brazil: "Brazil",
  Greenland: "Greenland",
  Russia: "Russia",
  China: "China",
  India: "India",
  Australia: "Australia",
  Algeria: "Algeria",
  Kazakhstan: "Kazakhstan",
  Argentina: "Argentina",
  "South Africa": "South Africa",
  "Saudi Arabia": "Saudi Arabia",
  Indonesia: "Indonesia",
  Egypt: "Egypt",
};

/** The five oceans, placed by hand on open water. */
export const OCEAN_LABELS: readonly AtlasPlace[] = [
  { name: "Atlantic Ocean", lat: 28, lon: -40, kind: "ocean" },
  { name: "Pacific Ocean", lat: 0, lon: -150, kind: "ocean" },
  { name: "Indian Ocean", lat: -20, lon: 80, kind: "ocean" },
  { name: "Arctic Ocean", lat: 82, lon: 0, kind: "ocean" },
  { name: "Southern Ocean", lat: -62, lon: 40, kind: "ocean" },
];

export function countryDisplayName(name: unknown): string | null {
  if (typeof name !== "string") return null;
  return COUNTRY_LABELS[name] ?? null;
}

/** Centre of the longest ring. Good enough for a 1:110m country label. */
export function longestRingCentroid(
  rings: readonly (readonly (readonly [number, number])[])[]
): { lon: number; lat: number } | null {
  let best: readonly (readonly [number, number])[] | null = null;
  for (const ring of rings) {
    if (ring.length < 3) continue;
    if (!best || ring.length > best.length) best = ring;
  }
  if (!best) return null;
  const last = best.length - 1;
  const closed =
    best[0]?.[0] === best[last]?.[0] && best[0]?.[1] === best[last]?.[1];
  const end = closed ? last : best.length;
  if (end < 3) return null;
  let lon = 0;
  let lat = 0;
  for (let i = 0; i < end; i++) {
    const point = best[i];
    if (!point) continue;
    lon += point[0];
    lat += point[1];
  }
  return { lon: lon / end, lat: lat / end };
}

export interface LabelCandidate {
  kind: "country" | "ocean";
  /** 1 faces the camera, 0 is the limb, negative is the far side. */
  facing: number;
  x: number;
  y: number;
}

/**
 * Which names to draw this frame. The most face-on win, and two names that
 * would sit on top of each other collapse to one.
 */
export function pickAtlasLabels(
  items: readonly LabelCandidate[],
  options: {
    countryOpacity: number;
    oceanOpacity: number;
    limit?: number;
    minGapPx?: number;
    minFacing?: number;
  }
): boolean[] {
  const limit = options.limit ?? 5;
  const gap = options.minGapPx ?? 76;
  const minFacing = options.minFacing ?? 0.46;
  const gap2 = gap * gap;
  const ranked = items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => {
      const fade =
        item.kind === "ocean" ? options.oceanOpacity : options.countryOpacity;
      return fade > 0.05 && item.facing >= minFacing;
    })
    .sort((a, b) => b.item.facing - a.item.facing);
  const chosen: { x: number; y: number }[] = [];
  const on = items.map(() => false);
  for (const { item, index } of ranked) {
    if (chosen.length >= limit) break;
    const crowded = chosen.some(
      (point) => (point.x - item.x) ** 2 + (point.y - item.y) ** 2 < gap2
    );
    if (crowded) continue;
    chosen.push(item);
    on[index] = true;
  }
  return on;
}
