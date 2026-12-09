/**
 * Which footprints from a vector tile become blocks.
 *
 * Overture and OpenFreeMap share this filter. A courtyard stays a hole.
 * When a tile has more footprints than the mesh can hold, the kept ones
 * are spread across the tile so one corner does not take the whole budget.
 */

import {
  buildingHeightKnown,
  parseBuildingHeight,
  parseBuildingMinHeight,
} from "./buildingHeight";

export interface LatLon {
  lat: number;
  lon: number;
}

const M_PER_DEG = 111_320;

export function ringAreaM2(ring: readonly LatLon[]): number {
  if (ring.length < 3) return 0;
  const lat0 = (ring[0].lat * Math.PI) / 180;
  const mLon = M_PER_DEG * Math.cos(lat0);
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    sum +=
      a.lon * mLon * (b.lat * M_PER_DEG) - b.lon * mLon * (a.lat * M_PER_DEG);
  }
  return sum / 2;
}

export interface FootprintProps {
  skip: boolean;
  hasParts: boolean;
  id: string | null;
  parentId: string | null;
  height: number;
  /** False when height is only the 12 m stand-in. */
  known: boolean;
  minH: number;
  roofShape: string | null;
  roofHeight: number | null;
  colour: unknown;
}

function flag(value: unknown): boolean {
  return value === true || value === 1 || value === "true" || value === "1";
}

/** Height, roof, and whether this feature should be drawn at all. */
export function footprintFromProps(
  props: Record<string, unknown> | null | undefined
): FootprintProps {
  const record = props ?? {};
  const id = typeof record.id === "string" ? record.id : null;
  const parentId =
    typeof record.building_id === "string" ? record.building_id : null;
  const roofShape =
    typeof record.roof_shape === "string" ? record.roof_shape : null;
  const roofHeight =
    typeof record.roof_height === "number" &&
    Number.isFinite(record.roof_height)
      ? record.roof_height
      : null;
  return {
    skip: flag(record.is_underground),
    hasParts: flag(record.has_parts),
    id,
    parentId,
    height: parseBuildingHeight(record),
    known: buildingHeightKnown(record),
    minH: parseBuildingMinHeight(record),
    roofShape,
    roofHeight,
    colour: record.facade_color ?? record.colour ?? record.color,
  };
}

/** The parent outline is skipped once its parts are in the same tile. */
export function parentCovered(
  hasParts: boolean,
  id: string | null,
  partParents: ReadonlySet<string>
): boolean {
  return hasParts && id != null && partParents.has(id);
}

export interface Shell {
  outer: LatLon[];
  holes: LatLon[][];
}

/**
 * A ring inside a larger ring is a courtyard, whatever way it was wound.
 * Mapbox tiles wind the outer ring clockwise once north is up, so the sign
 * of the area is not a reliable hole test. Rings under about a square
 * metre are dropped.
 */
export function shellsAndHoles(rings: readonly (readonly LatLon[])[]): Shell[] {
  const usable = rings.filter(
    (ring) => ring.length >= 3 && Math.abs(ringAreaM2(ring)) >= 1
  );
  const shells: LatLon[][] = [];
  const holes: LatLon[][] = [];
  for (const ring of usable) {
    const area = Math.abs(ringAreaM2(ring));
    const probe = ring[0];
    let insideLarger = false;
    for (const other of usable) {
      if (other === ring) continue;
      if (Math.abs(ringAreaM2(other)) <= area) continue;
      if (pointInLonLat(probe, other)) {
        insideLarger = true;
        break;
      }
    }
    if (insideLarger) holes.push(ring.slice());
    else shells.push(ring.slice());
  }
  if (shells.length === 0) return [];
  const groups: Shell[] = shells.map((outer) => ({ outer, holes: [] }));
  for (const hole of holes) {
    const probe = hole[0];
    let host = -1;
    let hostArea = Infinity;
    for (let i = 0; i < groups.length; i++) {
      const area = Math.abs(ringAreaM2(groups[i].outer));
      if (area >= hostArea) continue;
      if (!pointInLonLat(probe, groups[i].outer)) continue;
      host = i;
      hostArea = area;
    }
    if (host >= 0) groups[host].holes.push(hole);
  }
  return groups;
}

function pointInLonLat(p: LatLon, ring: readonly LatLon[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i];
    const b = ring[j];
    const crosses = a.lat > p.lat !== b.lat > p.lat;
    if (!crosses) continue;
    const x = ((b.lon - a.lon) * (p.lat - a.lat)) / (b.lat - a.lat) + a.lon;
    if (p.lon < x) inside = !inside;
  }
  return inside;
}

/** Shell area minus its holes, in square metres. */
export function footprintAreaM2(shell: Shell): number {
  let area = Math.abs(ringAreaM2(shell.outer));
  for (const hole of shell.holes) area -= Math.abs(ringAreaM2(hole));
  return area;
}

/**
 * Cell index inside an XYZ tile, `grid` by `grid`. Used to spread a cap
 * across the tile instead of keeping only the first footprints.
 */
export function tileCell(
  lat: number,
  lon: number,
  tileX: number,
  tileY: number,
  zoom: number,
  grid: number
): number {
  const n = 2 ** zoom;
  const fx = ((lon + 180) / 360) * n - tileX;
  const latRad = (lat * Math.PI) / 180;
  const fy =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) *
      n -
    tileY;
  const gx = Math.min(grid - 1, Math.max(0, Math.floor(fx * grid)));
  const gy = Math.min(grid - 1, Math.max(0, Math.floor(fy * grid)));
  return gy * grid + gx;
}

export function spreadByHeight<T>(
  items: readonly T[],
  limit: number,
  cellOf: (item: T) => number,
  heightOf: (item: T) => number,
  bins: number
): T[] {
  if (items.length <= limit) return items.slice();
  const cells: T[][] = Array.from({ length: bins }, () => []);
  for (const item of items) {
    let cell = cellOf(item);
    if (!Number.isFinite(cell) || cell < 0 || cell >= bins) cell = 0;
    cells[cell].push(item);
  }
  for (const cell of cells) {
    cell.sort((a, b) => heightOf(b) - heightOf(a));
  }
  const out: T[] = [];
  let round = 0;
  while (out.length < limit) {
    let added = false;
    for (const cell of cells) {
      const item = cell[round];
      if (!item) continue;
      out.push(item);
      added = true;
      if (out.length >= limit) break;
    }
    if (!added) break;
    round += 1;
  }
  return out;
}
