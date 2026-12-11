import {
  BufferGeometry,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  Uint32BufferAttribute,
  Vector3,
} from "three";
import { WGS84_ELLIPSOID } from "3d-tiles-renderer/three";
import { ensureCounterClockwise, type PlanPoint } from "./buildingPlacement";
import {
  areaCentroid,
  chooseRoof,
  ensureClockwise,
  triangulatePolygon,
} from "./buildingRoof";
import type { Rgb } from "./buildingTint";
import { mvtToLatLon, tileCenterLatLon } from "./tileCoords";

const DEG2RAD = Math.PI / 180;
const EARTH_M = 6_371_000;
/** Curved facades past this are stepped. A city tile stays one modest mesh. */
const MAX_RING = 40;
/**
 * A vertex this close to the tile edge is the cut, not a real corner.
 * East and south edges step into the next tile by this much so the two
 * halves cover the crack. West and north stay put, so the strip is drawn
 * once.
 */
export const TILE_CLIP_EPS_M = 1;
export const TILE_CLIP_OVERLAP_M = 1.6;

/** Tile edges in the mesh's east-north metres. The origin is the tile centre. */
export interface TileClip {
  minE: number;
  maxE: number;
  minN: number;
  maxN: number;
}

const _matrix = new Matrix4();
const _quat = new Quaternion();
const _origin = new Vector3();
const _scale = new Vector3();
const _pos = new Vector3();

export interface FootprintPart {
  ring: { lat: number; lon: number }[];
  /** Courtyard rings. Left open, so the garden is not a roof. */
  holes?: { lat: number; lon: number }[][];
  /** Metres of wall, from the part's base to its top, roof included. */
  extrudeM: number;
  /** Unscaled metres above the ellipsoid. The shader applies height scale. */
  baseRawM: number;
  color: Rgb;
  /** 0 brick, 1 concrete, 2 glass. */
  kind: number;
  /** 0..1. Shifts window columns. Floors stay locked to the ground. */
  seedUnit: number;
  /** Satellite tint for the roof. Null keeps the plain shade. */
  roof?: Rgb | null;
  roofShape?: string | null;
  roofHeight?: number | null;
}

function enu(
  latDeg: number,
  lonDeg: number,
  refLat: number,
  refLon: number
): PlanPoint {
  const north = (latDeg - refLat) * DEG2RAD * EARTH_M;
  const east =
    (lonDeg - refLon) * DEG2RAD * EARTH_M * Math.cos(refLat * DEG2RAD);
  return { east, north };
}

function decimate<T>(ring: T[]): T[] {
  if (ring.length <= MAX_RING) return ring;
  const step = Math.ceil(ring.length / MAX_RING);
  const out: T[] = [];
  for (let i = 0; i < ring.length; i += step) out.push(ring[i]);
  return out;
}

function uniqueOpen(
  ring: { lat: number; lon: number }[]
): { lat: number; lon: number }[] {
  const open = ring.slice();
  const last = open[open.length - 1];
  const first = open[0];
  if (
    last &&
    first &&
    last.lat === first.lat &&
    last.lon === first.lon &&
    open.length > 1
  ) {
    open.pop();
  }
  return decimate(open);
}

/** Unit direction of the longest wall. The sign is fixed to the north-east. */
function longestAxis(plan: readonly { east: number; north: number }[]): {
  x: number;
  y: number;
} {
  let best = 0;
  let x = 1;
  let y = 0;
  for (let i = 0; i < plan.length; i++) {
    const a = plan[i];
    const b = plan[(i + 1) % plan.length];
    const dx = b.east - a.east;
    const dy = b.north - a.north;
    const len = dx * dx + dy * dy;
    if (len <= best) continue;
    best = len;
    const span = Math.sqrt(len) || 1;
    x = dx / span;
    y = dy / span;
  }
  if (y < 0 || (y === 0 && x < 0)) {
    x = -x;
    y = -y;
  }
  return { x, y };
}

interface ClipSide {
  west: boolean;
  east: boolean;
  south: boolean;
  north: boolean;
}

function clipSide(point: PlanPoint, clip: TileClip): ClipSide {
  return {
    west: Math.abs(point.east - clip.minE) <= TILE_CLIP_EPS_M,
    east: Math.abs(point.east - clip.maxE) <= TILE_CLIP_EPS_M,
    south: Math.abs(point.north - clip.minN) <= TILE_CLIP_EPS_M,
    north: Math.abs(point.north - clip.maxN) <= TILE_CLIP_EPS_M,
  };
}

/** True when this edge is the straight cut between two vector tiles. */
export function isTileClipEdge(
  a: PlanPoint,
  b: PlanPoint,
  clip: TileClip
): boolean {
  const sa = clipSide(a, clip);
  const sb = clipSide(b, clip);
  return (
    (sa.west && sb.west) ||
    (sa.east && sb.east) ||
    (sa.south && sb.south) ||
    (sa.north && sb.north)
  );
}

/**
 * East and south cuts grow into the neighbour. That tile does not grow
 * back, so the shared strip has one roof.
 */
export function nudgeClipPoint(point: PlanPoint, clip: TileClip): PlanPoint {
  const side = clipSide(point, clip);
  return {
    east: point.east + (side.east ? TILE_CLIP_OVERLAP_M : 0),
    north: point.north - (side.south ? TILE_CLIP_OVERLAP_M : 0),
  };
}

function hitVertical(a: PlanPoint, b: PlanPoint, east: number): PlanPoint {
  const span = b.east - a.east;
  const t = span === 0 ? 0 : (east - a.east) / span;
  return { east, north: a.north + (b.north - a.north) * t };
}

function hitHorizontal(a: PlanPoint, b: PlanPoint, north: number): PlanPoint {
  const span = b.north - a.north;
  const t = span === 0 ? 0 : (north - a.north) / span;
  return { east: a.east + (b.east - a.east) * t, north };
}

function clipHalf(
  ring: readonly PlanPoint[],
  inside: (point: PlanPoint) => boolean,
  hit: (a: PlanPoint, b: PlanPoint) => PlanPoint
): PlanPoint[] {
  const out: PlanPoint[] = [];
  for (let i = 0; i < ring.length; i++) {
    const current = ring[i];
    const next = ring[(i + 1) % ring.length];
    const inCurrent = inside(current);
    const inNext = inside(next);
    if (inCurrent && inNext) out.push(next);
    else if (inCurrent && !inNext) out.push(hit(current, next));
    else if (!inCurrent && inNext) {
      out.push(hit(current, next));
      out.push(next);
    }
  }
  return out;
}

function dedupeRing(ring: readonly PlanPoint[]): PlanPoint[] {
  const out: PlanPoint[] = [];
  for (const point of ring) {
    const prev = out[out.length - 1];
    if (
      prev &&
      Math.hypot(prev.east - point.east, prev.north - point.north) < 0.05
    ) {
      continue;
    }
    out.push(point);
  }
  const first = out[0];
  const last = out[out.length - 1];
  if (
    first &&
    last &&
    out.length > 1 &&
    Math.hypot(first.east - last.east, first.north - last.north) < 0.05
  ) {
    out.pop();
  }
  return out;
}

/**
 * Cut a footprint back to the tile. Vector tiles keep a buffer past the
 * edge, and the straight cut through that buffer is the dark seam.
 */
function clipRingToTile(
  ring: readonly PlanPoint[],
  clip: TileClip
): PlanPoint[] {
  let current = ring.slice();
  current = clipHalf(
    current,
    (point) => point.east >= clip.minE - 1e-6,
    (a, b) => hitVertical(a, b, clip.minE)
  );
  current = clipHalf(
    current,
    (point) => point.east <= clip.maxE + 1e-6,
    (a, b) => hitVertical(a, b, clip.maxE)
  );
  current = clipHalf(
    current,
    (point) => point.north >= clip.minN - 1e-6,
    (a, b) => hitHorizontal(a, b, clip.minN)
  );
  current = clipHalf(
    current,
    (point) => point.north <= clip.maxN + 1e-6,
    (a, b) => hitHorizontal(a, b, clip.maxN)
  );
  return dedupeRing(current);
}

function wallSkips(
  ring: readonly PlanPoint[],
  clip: TileClip | null
): boolean[] {
  return ring.map((point, index) => {
    if (!clip) return false;
    const next = ring[(index + 1) % ring.length];
    return isTileClipEdge(point, next, clip);
  });
}

function appendFootprint(
  part: FootprintPart,
  tileLat: number,
  tileLon: number,
  positions: number[],
  bases: number[],
  colors: number[],
  roofs: number[],
  facades: number[],
  axes: number[],
  indices: number[],
  roofCounts: number[],
  clip: TileClip | null
): void {
  if (!(part.extrudeM > 0.5)) {
    roofCounts.push(0);
    return;
  }
  const open = uniqueOpen(part.ring);
  if (open.length < 3) {
    roofCounts.push(0);
    return;
  }
  let plan = ensureCounterClockwise(
    open.map((p) => enu(p.lat, p.lon, tileLat, tileLon))
  );
  let holePlans = (part.holes ?? [])
    .map((ring) => uniqueOpen(ring))
    .filter((ring) => ring.length >= 3)
    .map((ring) =>
      ensureClockwise(ring.map((p) => enu(p.lat, p.lon, tileLat, tileLon)))
    )
    .filter((ring) => ring.length >= 3);
  if (clip) {
    plan = clipRingToTile(plan, clip);
    holePlans = holePlans
      .map((ring) => clipRingToTile(ring, clip))
      .filter((ring) => ring.length >= 3);
  }
  if (plan.length < 3) {
    roofCounts.push(0);
    return;
  }
  const planSkip = wallSkips(plan, clip);
  const holeSkip = holePlans.map((ring) => wallSkips(ring, clip));
  if (clip) {
    for (let i = 0; i < plan.length; i++)
      plan[i] = nudgeClipPoint(plan[i], clip);
    for (const ring of holePlans) {
      for (let i = 0; i < ring.length; i++) {
        ring[i] = nudgeClipPoint(ring[i], clip);
      }
    }
  }
  const axis = longestAxis(plan);
  const roof = chooseRoof({
    plan,
    holes: holePlans.length,
    heightM: part.extrudeM,
    roofShape: part.roofShape,
    roofHeight: part.roofHeight,
  });
  const wallH = part.extrudeM - roof.rise;
  const rings = roof.rise > 0 ? [plan] : [plan, ...holePlans];
  const total = rings.reduce((sum, ring) => sum + ring.length, 0);
  const base = positions.length / 3;
  const pushVert = (east: number, north: number, z: number) => {
    positions.push(east, north, z);
    bases.push(part.baseRawM);
    colors.push(part.color.r, part.color.g, part.color.b);
    roofs.push(part.roof?.r ?? 0, part.roof?.g ?? 0, part.roof?.b ?? 0);
    facades.push(wallH, part.seedUnit, part.kind);
    axes.push(axis.x, axis.y);
  };
  for (const ring of rings) {
    for (const p of ring) pushVert(p.east, p.north, 0);
  }
  for (const ring of rings) {
    for (const p of ring) pushVert(p.east, p.north, wallH);
  }
  let capStart = -1;
  if (roof.rise > 0) {
    capStart = positions.length / 3;
    const centroid = areaCentroid(plan);
    for (const p of plan) {
      pushVert(
        centroid.east + (p.east - centroid.east) * roof.cap,
        centroid.north + (p.north - centroid.north) * roof.cap,
        part.extrudeM
      );
    }
  }
  const skipRings = roof.rise > 0 ? [planSkip] : [planSkip, ...holeSkip];
  let start = 0;
  for (let ringIndex = 0; ringIndex < rings.length; ringIndex++) {
    const ring = rings[ringIndex];
    const count = ring.length;
    const skip = skipRings[ringIndex];
    for (let i = 0; i < count; i++) {
      if (skip[i]) continue;
      const j = (i + 1) % count;
      const b0 = base + start + i;
      const b1 = base + start + j;
      const t0 = base + total + start + i;
      const t1 = base + total + start + j;
      indices.push(b0, b1, t0, b1, t1, t0);
    }
    start += count;
  }
  if (capStart >= 0) {
    const n = plan.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const e0 = base + total + i;
      const e1 = base + total + j;
      const c0 = capStart + i;
      const c1 = capStart + j;
      indices.push(e0, e1, c0, e1, c1, c0);
    }
    for (let i = 1; i < n - 1; i++) {
      indices.push(capStart, capStart + i, capStart + i + 1);
    }
    for (let i = 1; i < n - 1; i++) {
      indices.push(base, base + i + 1, base + i);
    }
  } else {
    const tris = triangulatePolygon(plan, holePlans);
    for (let t = 0; t < tris.length; t += 3) {
      const a = tris[t];
      const b = tris[t + 1];
      const c = tris[t + 2];
      indices.push(base + total + a, base + total + b, base + total + c);
      indices.push(base + c, base + b, base + a);
    }
  }
  roofCounts.push(positions.length / 3 - base);
}

/**
 * One mesh for a tile: every footprint in the tile's east-north-up frame,
 * sitting on the ellipsoid. Ground lift is a per-vertex `aBase` attribute.
 */
export function buildTileGeometry(
  parts: readonly FootprintPart[],
  tileLat: number,
  tileLon: number,
  clip: TileClip | null = null
): BufferGeometry | null {
  const positions: number[] = [];
  const bases: number[] = [];
  const colors: number[] = [];
  const roofs: number[] = [];
  const facades: number[] = [];
  const axes: number[] = [];
  const indices: number[] = [];
  const roofCounts: number[] = [];

  for (const part of parts) {
    appendFootprint(
      part,
      tileLat,
      tileLon,
      positions,
      bases,
      colors,
      roofs,
      facades,
      axes,
      indices,
      roofCounts,
      clip
    );
  }

  if (positions.length === 0) return null;
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("aBase", new Float32BufferAttribute(bases, 1));
  geometry.setAttribute("aColor", new Float32BufferAttribute(colors, 3));
  geometry.setAttribute("aRoof", new Float32BufferAttribute(roofs, 3));
  geometry.setAttribute("aFacade", new Float32BufferAttribute(facades, 3));
  geometry.setAttribute("aAxis", new Float32BufferAttribute(axes, 2));
  geometry.setIndex(new Uint32BufferAttribute(indices, 1));
  geometry.userData.roofCounts = roofCounts;
  geometry.computeBoundingSphere();
  if (geometry.boundingSphere) geometry.boundingSphere.radius += 500;
  return geometry;
}

/**
 * Paint roof samples onto a mesh that was built before the picture arrived.
 * Counts line up with the parts passed to {@link buildTileGeometry}.
 */
export function writeRoofAttribute(
  geometry: BufferGeometry,
  parts: readonly { roof?: Rgb | null }[]
): void {
  const attr = geometry.getAttribute("aRoof");
  const counts = geometry.userData.roofCounts as number[] | undefined;
  if (!attr || !counts || !("setXYZ" in attr)) return;
  let vertex = 0;
  for (let i = 0; i < counts.length; i++) {
    const n = counts[i];
    const roof = parts[i]?.roof;
    if (roof && n > 0) {
      for (let v = 0; v < n; v++) {
        attr.setXYZ(vertex + v, roof.r, roof.g, roof.b);
      }
    }
    vertex += n;
  }
  attr.needsUpdate = true;
}

/**
 * Tile edges in east-north metres around the tile centre. A building cut
 * along one of these lines is not a facade.
 */
export function tileClipMetres(
  tileX: number,
  tileY: number,
  zoom: number
): TileClip {
  const center = tileCenterLatLon(tileX, tileY, zoom);
  const nw = mvtToLatLon(0, 0, tileX, tileY, zoom);
  const se = mvtToLatLon(4096, 4096, tileX, tileY, zoom);
  const west = enu(center.lat, nw.lon, center.lat, center.lon);
  const east = enu(center.lat, se.lon, center.lat, center.lon);
  const north = enu(nw.lat, center.lon, center.lat, center.lon);
  const south = enu(se.lat, center.lon, center.lat, center.lon);
  return {
    minE: west.east,
    maxE: east.east,
    minN: south.north,
    maxN: north.north,
  };
}

/** Place a tile mesh on the ellipsoid. Vertices are metres in the ENU frame. */
export function placeOnEllipsoid(
  target: { position: Vector3; quaternion: Quaternion },
  latDeg: number,
  lonDeg: number
): void {
  const lat = latDeg * DEG2RAD;
  const lon = lonDeg * DEG2RAD;
  WGS84_ELLIPSOID.getCartographicToPosition(lat, lon, 0, _pos);
  target.position.copy(_pos);
  WGS84_ELLIPSOID.getEastNorthUpFrame(lat, lon, 0, _matrix);
  _matrix.decompose(_origin, _quat, _scale);
  target.quaternion.copy(_quat);
}
