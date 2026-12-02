/**
 * Wide-zoom coastlines.
 *
 * Natural Earth 1:110m still draws every Arctic island and every fjord.
 * From a whole continent those lines pile up into a scribble. This builds
 * a quieter copy: drop a bend the screen cannot resolve, and leave out an
 * island that would be smaller than the stroke. The overlay crossfades to
 * the full line as the camera comes in, so nothing pops.
 *
 * Pure. The borders overlay is the only caller, and it is loaded on demand.
 */

const DEG = Math.PI / 180;
const EARTH_RADIUS_KM = 6371;

/**
 * A bend smaller than this, in CSS pixels at the wide view, is straightened.
 * About twenty two pixels: a fjord that is only a wiggle goes away, and a
 * gulf the size of Hudson Bay stays.
 */
export const COAST_TOLERANCE_PX = 22;

/**
 * An island smaller than this on a side, in CSS pixels at the wide view,
 * is left out. On a whole continent the Arctic archipelago is a stack of
 * outlines, and that stack reads as a scribble even after the fjords are
 * smoothed. Twenty eight pixels keeps Ireland, Iceland, and Cuba, and
 * leaves out the smaller Arctic islands until the camera comes closer.
 */
export const COAST_MIN_ISLAND_PX = 28;

/**
 * At this camera distance (from the globe centre, in globe radii) the
 * generalized line is all you see. A tilted Canada smoke frame puts the
 * eye near 2.23, and the Atlantic view is farther, so both are fully
 * generalized. Closer than {@link COAST_DETAIL_DISTANCE} the full line
 * has taken over.
 */
export const COAST_GENERAL_DISTANCE = 2.15;
export const COAST_DETAIL_DISTANCE = 1.55;

/**
 * Longest great-circle step handed to the line mesh. A longer chord is
 * treated as a break in the data and is not drawn, so a simplified edge
 * is split before it reaches that.
 */
export const MAX_COAST_CHORD_RAD = 0.28;

/** A ring this wide is a continent or a large country, never a speck. */
const KEEP_SPAN_DEG = 15;

/**
 * A province or state line this close to the country shore, in degrees,
 * is the same coast drawn again. The detailed shore wanders about a
 * degree off the country line inside a fjord, so the match has to cover
 * that. Leaving those lines in draws a second stroke, and the pair reads
 * as a ladder. An inland border is farther away and stays.
 */
export const COAST_MATCH_DEG = 1.8;

export interface CoastSimplifyOptions {
  /** Drop a vertex within this great-circle distance of the chord, in radians. */
  toleranceRad: number;
  /** Drop a closed ring whose area is below this, in square kilometres. */
  minAreaKm2: number;
}

type LonLat = readonly [number, number];
type Vec = readonly [number, number, number];

export interface CoastLodWeights {
  /** Share of the generalized line. */
  general: number;
  /** Share of the full line. The two sum to 1. */
  detail: number;
}

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function smoothstep(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/**
 * How the two coastlines share the stroke. `detail` is 0 on a wide view
 * and 1 up close. They sum to 1, so the line does not get heavier as one
 * fades in and the other fades out.
 */
export function coastLodWeights(distance: number): CoastLodWeights {
  if (!Number.isFinite(distance)) return { general: 1, detail: 0 };
  if (distance >= COAST_GENERAL_DISTANCE) return { general: 1, detail: 0 };
  if (distance <= COAST_DETAIL_DISTANCE) return { general: 0, detail: 1 };
  const t =
    (COAST_GENERAL_DISTANCE - distance) /
    (COAST_GENERAL_DISTANCE - COAST_DETAIL_DISTANCE);
  const detail = smoothstep(t);
  return { general: 1 - detail, detail };
}

/**
 * Great-circle radians one CSS pixel covers on the surface under the camera.
 * `distance` is from the globe centre. The surface is one radius in, so the
 * scale uses altitude, not the distance to the centre.
 */
export function coastRadiansPerPixel(
  distance: number,
  fovDeg: number,
  viewportHeightPx: number
): number {
  const altitude = Math.max(0.02, distance - 1);
  const height = Math.max(1, viewportHeightPx);
  const fov = (fovDeg * Math.PI) / 180;
  if (!Number.isFinite(fov) || fov <= 0.05 || fov >= Math.PI - 0.05) {
    return (2 * Math.tan((45 * DEG) / 2) * altitude) / height;
  }
  return (2 * Math.tan(fov / 2) * altitude) / height;
}

/**
 * Simplification for the generalized coast, chosen so the wide view is
 * clean on this screen. A taller viewport keeps more detail. A higher
 * camera simplifies more.
 */
export function coastWideOptions(input: {
  distance: number;
  fovDeg: number;
  viewportHeightPx: number;
}): CoastSimplifyOptions {
  const radiansPerPixel = coastRadiansPerPixel(
    input.distance,
    input.fovDeg,
    input.viewportHeightPx
  );
  const kmPerPixel = radiansPerPixel * EARTH_RADIUS_KM;
  return {
    toleranceRad: radiansPerPixel * COAST_TOLERANCE_PX,
    minAreaKm2:
      COAST_MIN_ISLAND_PX * COAST_MIN_ISLAND_PX * kmPerPixel * kmPerPixel,
  };
}

function toVec(point: LonLat): Vec {
  const lat = point[1] * DEG;
  const lon = point[0] * DEG;
  const cos = Math.cos(lat);
  return [cos * Math.cos(lon), cos * Math.sin(lon), Math.sin(lat)];
}

function fromVec(v: Vec): [number, number] {
  const lat = Math.asin(Math.min(1, Math.max(-1, v[2]))) / DEG;
  let lon = Math.atan2(v[1], v[0]) / DEG;
  if (lon > 180) lon -= 360;
  if (lon < -180) lon += 360;
  return [lon, lat];
}

function dot(a: Vec, b: Vec): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a: Vec, b: Vec): Vec {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function hypot3(v: Vec): number {
  return Math.hypot(v[0], v[1], v[2]);
}

function angleBetween(a: Vec, b: Vec): number {
  return Math.acos(Math.min(1, Math.max(-1, dot(a, b))));
}

/** Great-circle distance from `p` to the arc `ab`, in radians. */
function distanceToArc(p: Vec, a: Vec, b: Vec): number {
  const span = angleBetween(a, b);
  if (span < 1e-8) return angleBetween(p, a);
  const n = cross(a, b);
  const nlen = hypot3(n);
  if (nlen < 1e-10) return Math.min(angleBetween(p, a), angleBetween(p, b));
  const nh: Vec = [n[0] / nlen, n[1] / nlen, n[2] / nlen];
  const along = Math.atan2(dot(cross(a, p), nh), dot(a, p));
  if (along <= 0) return angleBetween(p, a);
  if (along >= span) return angleBetween(p, b);
  return Math.asin(Math.min(1, Math.abs(dot(p, nh))));
}

function samePoint(a: LonLat, b: LonLat): boolean {
  return Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;
}

function finiteRing(line: readonly LonLat[]): LonLat[] {
  const out: LonLat[] = [];
  for (const point of line) {
    if (!point) continue;
    const lon = point[0];
    const lat = point[1];
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
    if (Math.abs(lon) > 180 || Math.abs(lat) > 90) continue;
    const prev = out[out.length - 1];
    if (prev && samePoint(prev, point)) continue;
    out.push(point);
  }
  return out;
}

function isClosed(line: readonly LonLat[]): boolean {
  const first = line[0];
  const last = line[line.length - 1];
  return line.length >= 4 && !!first && !!last && samePoint(first, last);
}

/**
 * Area of a closed ring, in square kilometres.
 * The ring may repeat its first point at the end. Longitude jumps across
 * the antimeridian count the short way.
 */
export function ringAreaKm2(ring: readonly LonLat[]): number {
  const n = ring.length;
  if (n < 4) return 0;
  let total = 0;
  for (let i = 0; i < n; i++) {
    const prev = ring[(i + n - 1) % n];
    const curr = ring[i];
    const next = ring[(i + 1) % n];
    if (!prev || !curr || !next) continue;
    let dLon = (next[0] - prev[0]) * DEG;
    if (dLon > Math.PI) dLon -= 2 * Math.PI;
    else if (dLon < -Math.PI) dLon += 2 * Math.PI;
    total += dLon * Math.sin(curr[1] * DEG);
  }
  return Math.abs((total * EARTH_RADIUS_KM * EARTH_RADIUS_KM) / 2);
}

function ringSpanDeg(ring: readonly LonLat[]): number {
  let minLat = 90;
  let maxLat = -90;
  let minLon = 180;
  let maxLon = -180;
  for (const point of ring) {
    if (point[1] < minLat) minLat = point[1];
    if (point[1] > maxLat) maxLat = point[1];
    if (point[0] < minLon) minLon = point[0];
    if (point[0] > maxLon) maxLon = point[0];
  }
  const lonSpan = maxLon - minLon;
  return Math.max(lonSpan > 180 ? 360 - lonSpan : lonSpan, maxLat - minLat);
}

function closeRing(open: readonly LonLat[]): [number, number][] {
  const out = open.map((point) => [point[0], point[1]] as [number, number]);
  const first = out[0];
  const last = out[out.length - 1];
  if (first && (!last || !samePoint(first, last)))
    out.push([first[0], first[1]]);
  return out;
}

function douglasPeucker(
  vecs: readonly Vec[],
  indices: readonly number[],
  toleranceRad: number,
  keep: Set<number>
): void {
  const stack: Array<[number, number]> = [[0, indices.length - 1]];
  while (stack.length > 0) {
    const next = stack.pop();
    if (!next) break;
    const [start, end] = next;
    if (end <= start + 1) continue;
    const a = vecs[indices[start] ?? 0];
    const b = vecs[indices[end] ?? 0];
    if (!a || !b) continue;
    let maxDist = 0;
    let mid = -1;
    for (let i = start + 1; i < end; i++) {
      const index = indices[i];
      const point = index === undefined ? undefined : vecs[index];
      if (!point) continue;
      const dist = distanceToArc(point, a, b);
      if (dist > maxDist) {
        maxDist = dist;
        mid = i;
      }
    }
    if (mid >= 0 && maxDist > toleranceRad) {
      const kept = indices[mid];
      if (kept !== undefined) keep.add(kept);
      stack.push([start, mid], [mid, end]);
    }
  }
}

function simplifyOpen(
  open: readonly LonLat[],
  toleranceRad: number
): [number, number][] {
  if (open.length < 3 || !(toleranceRad > 0)) {
    return open.map((point) => [point[0], point[1]]);
  }
  const vecs = open.map(toVec);
  const keep = new Set<number>([0, open.length - 1]);
  douglasPeucker(
    vecs,
    open.map((_, index) => index),
    toleranceRad,
    keep
  );
  const out: [number, number][] = [];
  for (let i = 0; i < open.length; i++) {
    if (!keep.has(i)) continue;
    const point = open[i];
    if (point) out.push([point[0], point[1]]);
  }
  return out;
}

function simplifyClosed(
  open: readonly LonLat[],
  toleranceRad: number
): [number, number][] | null {
  if (open.length < 3) return null;
  if (!(toleranceRad > 0) || open.length < 4) return closeRing(open);
  const vecs = open.map(toVec);
  const n = open.length;
  let best = -1;
  let ia = 0;
  let ib = 0;
  for (let i = 0; i < n; i++) {
    const a = vecs[i];
    if (!a) continue;
    for (let j = i + 1; j < n; j++) {
      const b = vecs[j];
      if (!b) continue;
      const score = 1 - dot(a, b);
      if (score > best) {
        best = score;
        ia = i;
        ib = j;
      }
    }
  }
  const a = vecs[ia];
  const b = vecs[ib];
  if (!a || !b || angleBetween(a, b) < 1e-4) return closeRing(open.slice(0, 3));
  const keep = new Set<number>([ia, ib]);
  const chain = (from: number, to: number): number[] => {
    const indices: number[] = [];
    for (let k = from; k !== to; k = (k + 1) % n) indices.push(k);
    indices.push(to);
    return indices;
  };
  douglasPeucker(vecs, chain(ia, ib), toleranceRad, keep);
  douglasPeucker(vecs, chain(ib, ia), toleranceRad, keep);
  const kept: LonLat[] = [];
  for (let i = 0; i < n; i++) {
    if (!keep.has(i)) continue;
    const point = open[i];
    if (point) kept.push(point);
  }
  if (kept.length < 3) return null;
  return closeRing(kept);
}

function slerp(a: Vec, b: Vec, t: number): Vec {
  const omega = angleBetween(a, b);
  if (omega < 1e-6) return a;
  const s = Math.sin(omega);
  const w1 = Math.sin((1 - t) * omega) / s;
  const w2 = Math.sin(t * omega) / s;
  return [a[0] * w1 + b[0] * w2, a[1] * w1 + b[1] * w2, a[2] * w1 + b[2] * w2];
}

function splitLongChords(
  line: readonly LonLat[],
  maxRad: number
): [number, number][] {
  const first = line[0];
  if (!first || line.length < 2 || !(maxRad > 0)) {
    return line.map((point) => [point[0], point[1]]);
  }
  const out: [number, number][] = [[first[0], first[1]]];
  for (let i = 1; i < line.length; i++) {
    const prev = line[i - 1];
    const curr = line[i];
    if (!prev || !curr) continue;
    const omega = angleBetween(toVec(prev), toVec(curr));
    if (omega > maxRad && omega < Math.PI * 0.85) {
      const steps = Math.ceil(omega / maxRad);
      const a = toVec(prev);
      const b = toVec(curr);
      for (let step = 1; step < steps; step++) {
        out.push(fromVec(slerp(a, b, step / steps)));
      }
    }
    out.push([curr[0], curr[1]]);
  }
  return out;
}

function pointKey(lon: number, lat: number): string {
  return `${lon.toFixed(5)},${lat.toFixed(5)}`;
}

/**
 * One copy of every shared border, in the order the shoreline was drawn.
 * Neighbouring countries store the same shore twice. Simplifying each copy
 * on its own pulls them apart, and two strokes a pixel apart look like a
 * ladder. The second copy of an edge is left out. The first copy keeps its
 * place in the ring, so the coast stays one chain instead of a zigzag
 * joined up from whichever edge came next.
 */
function dedupeSharedEdges(
  lines: ReadonlyArray<ReadonlyArray<LonLat>>
): [number, number][][] {
  const seen = new Set<string>();
  const out: [number, number][][] = [];
  for (const line of lines) {
    let current: [number, number][] = [];
    const flush = (): void => {
      if (current.length >= 2) out.push(current);
      current = [];
    };
    for (let i = 0; i + 1 < line.length; i++) {
      const p = line[i];
      const q = line[i + 1];
      if (!p || !q) continue;
      const a = pointKey(p[0], p[1]);
      const b = pointKey(q[0], q[1]);
      if (a === b) continue;
      const edge = a < b ? `${a}|${b}` : `${b}|${a}`;
      if (seen.has(edge)) {
        flush();
        continue;
      }
      seen.add(edge);
      if (current.length === 0) current.push([p[0], p[1]]);
      current.push([q[0], q[1]]);
    }
    flush();
  }
  return out;
}

export interface CoastIndex {
  cells: Map<string, Array<[number, number]>>;
}

/** Points of the country shore, grouped so a nearby border can be found. */
export function indexCoast(
  lines: ReadonlyArray<ReadonlyArray<LonLat>>
): CoastIndex {
  const cells = new Map<string, Array<[number, number]>>();
  for (const line of lines) {
    for (const point of line) {
      if (!point) continue;
      const key = `${Math.floor(point[0])},${Math.floor(point[1])}`;
      const bucket = cells.get(key);
      if (bucket) bucket.push([point[0], point[1]]);
      else cells.set(key, [[point[0], point[1]]]);
    }
  }
  return { cells };
}

function nearCoast(point: LonLat, index: CoastIndex, maxDeg: number): boolean {
  const x0 = Math.floor(point[0]);
  const y0 = Math.floor(point[1]);
  const reach = Math.max(1, Math.ceil(maxDeg));
  for (let dx = -reach; dx <= reach; dx++) {
    for (let dy = -reach; dy <= reach; dy++) {
      const bucket = index.cells.get(`${x0 + dx},${y0 + dy}`);
      if (!bucket) continue;
      for (const other of bucket) {
        let dLon = point[0] - other[0];
        if (dLon > 180) dLon -= 360;
        else if (dLon < -180) dLon += 360;
        if (Math.hypot(dLon, point[1] - other[1]) <= maxDeg) return true;
      }
    }
  }
  return false;
}

/**
 * Province and state lines with the country shore taken off. A run that
 * lies on the shore is the coast again, so it is left out. The inland part
 * of the same line stays, with its original points, so a border that leaves
 * the coast is still one continuous stroke and the interior grid is not
 * broken into dashes.
 */
export function inlandBorders(
  lines: ReadonlyArray<ReadonlyArray<LonLat>>,
  index: CoastIndex,
  maxDeg = COAST_MATCH_DEG
): [number, number][][] {
  const limit = Number.isFinite(maxDeg) ? Math.max(0, maxDeg) : 0;
  const out: [number, number][][] = [];
  for (const line of lines) {
    if (line.length < 2) continue;
    if (limit <= 0) {
      out.push(line.map((point) => [point[0], point[1]]));
      continue;
    }
    let run: [number, number][] = [];
    const flush = (): void => {
      if (run.length >= 2) out.push(run);
      run = [];
    };
    for (const point of line) {
      if (!point) continue;
      if (nearCoast(point, index, limit)) {
        flush();
        continue;
      }
      run.push([point[0], point[1]]);
    }
    flush();
  }
  return out;
}

/**
 * Generalized coastlines for a wide view.
 * Closed rings under the area threshold are dropped, unless the ring spans
 * a continent (a polar ring can report a tiny area). A shared border is
 * kept from the first ring that draws it, in that ring's order, so a
 * neighbour cannot draw a second stroke. What remains is simplified, then
 * split so no edge is long enough for the line mesh to skip it.
 */
export function generalizeCoastLines(
  lines: ReadonlyArray<ReadonlyArray<LonLat>>,
  options: CoastSimplifyOptions
): [number, number][][] {
  const tolerance = Number.isFinite(options.toleranceRad)
    ? Math.max(0, options.toleranceRad)
    : 0;
  const minArea = Number.isFinite(options.minAreaKm2)
    ? Math.max(0, options.minAreaKm2)
    : 0;
  const kept: LonLat[][] = [];
  for (const line of lines) {
    const cleaned = finiteRing(line);
    if (cleaned.length < 2) continue;
    if (
      isClosed(cleaned) &&
      ringSpanDeg(cleaned) < KEEP_SPAN_DEG &&
      ringAreaKm2(cleaned) < minArea
    ) {
      continue;
    }
    kept.push(cleaned);
  }
  const out: [number, number][][] = [];
  for (const line of dedupeSharedEdges(kept)) {
    let simplified: [number, number][] | null;
    if (isClosed(line)) {
      simplified = simplifyClosed(line.slice(0, -1), tolerance);
    } else {
      simplified = simplifyOpen(line, tolerance);
    }
    if (!simplified || simplified.length < 2) continue;
    const split = splitLongChords(simplified, MAX_COAST_CHORD_RAD);
    if (split.length >= 2) out.push(split);
  }
  return out;
}
