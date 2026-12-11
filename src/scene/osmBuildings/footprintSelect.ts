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
 * How wide the footprint is, in metres. A long thin wing, including one
 * turned at an angle, is measured across. The box alone treats a diagonal
 * sliver as a square, so the area spread along the longer side is used
 * when that is narrower.
 */
export function footprintAcrossM(shell: Shell): number {
  const ring = shell.outer;
  if (ring.length === 0) return 0;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;
  for (const point of ring) {
    if (point.lat < minLat) minLat = point.lat;
    if (point.lat > maxLat) maxLat = point.lat;
    if (point.lon < minLon) minLon = point.lon;
    if (point.lon > maxLon) maxLon = point.lon;
  }
  const mid = (((minLat + maxLat) / 2) * Math.PI) / 180;
  const north = Math.abs(maxLat - minLat) * M_PER_DEG;
  const east = Math.abs(maxLon - minLon) * M_PER_DEG * Math.cos(mid);
  if (!Number.isFinite(north) || !Number.isFinite(east)) return 0;
  const boxShort = Math.min(north, east);
  const boxLong = Math.max(north, east);
  const area = Math.abs(ringAreaM2(ring));
  const fromArea = boxLong > 1 ? area / boxLong : boxShort;
  if (!Number.isFinite(fromArea)) return boxShort;
  return Math.min(boxShort, fromArea);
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

export interface LonLatBox {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
}

export function shellBox(shell: Shell): LonLatBox {
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;
  for (const point of shell.outer) {
    if (point.lat < minLat) minLat = point.lat;
    if (point.lat > maxLat) maxLat = point.lat;
    if (point.lon < minLon) minLon = point.lon;
    if (point.lon > maxLon) maxLon = point.lon;
  }
  return { minLat, maxLat, minLon, maxLon };
}

function boxesOverlap(a: LonLatBox, b: LonLatBox): boolean {
  return (
    a.minLat <= b.maxLat &&
    a.maxLat >= b.minLat &&
    a.minLon <= b.maxLon &&
    a.maxLon >= b.minLon
  );
}

export function ringProbe(ring: readonly LatLon[]): LatLon {
  let lat = 0;
  let lon = 0;
  if (ring.length === 0) return { lat: 0, lon: 0 };
  for (const point of ring) {
    lat += point.lat;
    lon += point.lon;
  }
  return { lat: lat / ring.length, lon: lon / ring.length };
}

/** True when the point is inside the outer ring and outside every hole. */
export function shellContains(shell: Shell, point: LatLon): boolean {
  if (!pointInLonLat(point, shell.outer)) return false;
  for (const hole of shell.holes) {
    if (pointInLonLat(point, hole)) return false;
  }
  return true;
}

const COVER_CELL = 0.003;

function coverKeys(box: LonLatBox): string[] {
  const x0 = Math.floor(box.minLon / COVER_CELL);
  const x1 = Math.floor(box.maxLon / COVER_CELL);
  const y0 = Math.floor(box.minLat / COVER_CELL);
  const y1 = Math.floor(box.maxLat / COVER_CELL);
  const keys: string[] = [];
  const span = (x1 - x0 + 1) * (y1 - y0 + 1);
  if (span > 64) return keys;
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) keys.push(`${x}:${y}`);
  }
  return keys;
}

/**
 * Drop an unmeasured footprint that sits on a measured building, or that
 * covers one. The measured walls stay. A big unmeasured outline used to
 * paint a carpet over the towers.
 */
export function withoutCoveringDuplicates<
  T extends { shell: Shell; known: boolean },
>(items: readonly T[]): T[] {
  const known: { item: T; box: LonLatBox; probe: LatLon }[] = [];
  const grid = new Map<string, number[]>();
  for (const item of items) {
    if (!item.known) continue;
    const box = shellBox(item.shell);
    const at = known.length;
    known.push({ item, box, probe: ringProbe(item.shell.outer) });
    for (const key of coverKeys(box)) {
      const list = grid.get(key);
      if (list) list.push(at);
      else grid.set(key, [at]);
    }
  }
  const out: T[] = [];
  for (const item of items) {
    if (item.known) {
      out.push(item);
      continue;
    }
    const box = shellBox(item.shell);
    const probe = ringProbe(item.shell.outer);
    const seen = new Set<number>();
    let drop = false;
    for (const key of coverKeys(box)) {
      const list = grid.get(key);
      if (!list) continue;
      for (const at of list) {
        if (seen.has(at)) continue;
        seen.add(at);
        const host = known[at];
        if (!boxesOverlap(box, host.box)) continue;
        if (shellContains(host.item.shell, probe)) {
          drop = true;
          break;
        }
        if (shellContains(item.shell, host.probe)) {
          drop = true;
          break;
        }
      }
      if (drop) break;
    }
    if (!drop) out.push(item);
  }
  return out;
}

/**
 * Measured buildings fill the mesh first. Implied blocks only use the
 * room that is left, and only up to `impliedLimit`, so a city of towers
 * is not buried under every unmeasured shed that slipped the area test.
 */
export function fillBuildingBudget<T>(
  known: readonly T[],
  implied: readonly T[],
  limit: number,
  impliedLimit: number,
  cellOf: (item: T) => number,
  heightOf: (item: T) => number,
  bins: number
): T[] {
  const cap = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 0;
  const extra = Number.isFinite(impliedLimit)
    ? Math.max(0, Math.floor(impliedLimit))
    : 0;
  const keptKnown = spreadByHeight(known, cap, cellOf, heightOf, bins);
  const room = cap - keptKnown.length;
  if (room <= 0) return keptKnown;
  const keptImplied = spreadByHeight(
    implied,
    Math.min(room, extra),
    cellOf,
    heightOf,
    bins
  );
  return keptKnown.concat(keptImplied);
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
