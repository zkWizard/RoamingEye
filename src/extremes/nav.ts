import {
  EARTH_EXTREMES,
  type EarthExtreme,
  type ExtremeCategory,
} from "./data";

export type ExtremeFilter = ExtremeCategory | "all";

/** Extremes in catalog order, optionally limited to one category. */
export function filterExtremes(
  filter: ExtremeFilter,
  catalog: readonly EarthExtreme[] = EARTH_EXTREMES
): EarthExtreme[] {
  if (filter === "all") return catalog.slice();
  return catalog.filter((extreme) => extreme.category === filter);
}

export function indexOfExtreme(
  id: string,
  list: readonly EarthExtreme[]
): number {
  return list.findIndex((extreme) => extreme.id === id);
}

/** Step through the list and wrap at both ends. */
export function stepExtreme(
  list: readonly EarthExtreme[],
  currentId: string,
  direction: 1 | -1
): EarthExtreme | undefined {
  if (list.length === 0) return undefined;
  const index = indexOfExtreme(currentId, list);
  const from = index < 0 ? 0 : index;
  const next = (from + direction + list.length) % list.length;
  return list[next];
}

/**
 * Pick a random extreme. When the list has more than one entry, skip the
 * current id so Random always moves.
 */
export function randomExtreme(
  list: readonly EarthExtreme[],
  currentId: string | undefined,
  random: () => number = Math.random
): EarthExtreme | undefined {
  if (list.length === 0) return undefined;
  if (list.length === 1) return list[0];
  const pool = currentId
    ? list.filter((extreme) => extreme.id !== currentId)
    : list.slice();
  const pick = pool[Math.floor(random() * pool.length)];
  return pick ?? list[0];
}
