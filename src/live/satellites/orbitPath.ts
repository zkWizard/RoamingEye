/** Minutes of track drawn behind the station. That part fades out. */
export const PATH_BEHIND_MIN = 25;
/** Minutes of track drawn ahead. The label names this window. */
export const PATH_AHEAD_MIN = 90;

export const PATH_LABEL = "ISS path, next 90 min";

/** How many ground samples `trackPaths` writes, one per minute. */
export function groundSampleCount(): number {
  return PATH_BEHIND_MIN + PATH_AHEAD_MIN + 1;
}

/** Minutes from now for sample `index`. Negative is behind the station. */
export function groundMinutes(index: number): number {
  return index - PATH_BEHIND_MIN;
}

/**
 * Opacity along the path. Behind the station it falls to nothing.
 * Ahead it stays bright, then eases toward the far end.
 */
export function pathFade(minutesFromNow: number): number {
  if (!Number.isFinite(minutesFromNow)) return 0;
  if (minutesFromNow <= -PATH_BEHIND_MIN) return 0;
  if (minutesFromNow < 0) {
    const along = (minutesFromNow + PATH_BEHIND_MIN) / PATH_BEHIND_MIN;
    return along * along;
  }
  const ahead = Math.min(1, minutesFromNow / PATH_AHEAD_MIN);
  return 1 - ahead * ahead * 0.42;
}

/**
 * Width along the path, 1 beside the station and 0 at each end.
 * The forward arc narrows the whole way, so the line is already fine
 * where it slips under the side panel, then ends in a point.
 */
export function pathTaper(minutesFromNow: number): number {
  if (!Number.isFinite(minutesFromNow)) return 0;
  if (minutesFromNow <= -PATH_BEHIND_MIN || minutesFromNow >= PATH_AHEAD_MIN) {
    return 0;
  }
  if (minutesFromNow < 0) {
    const along = (minutesFromNow + PATH_BEHIND_MIN) / PATH_BEHIND_MIN;
    return along * along;
  }
  const ahead = minutesFromNow / PATH_AHEAD_MIN;
  const tip = Math.cos((ahead * Math.PI) / 2);
  // A followed view only shows the first stretch of the 90 minutes, so
  // the line has to narrow there. A thin remainder runs out to the tip.
  const u = Math.min(1, minutesFromNow / 18);
  const fast = Math.cos((u * Math.PI) / 2);
  return 0.16 * tip + 0.84 * fast * fast;
}

export interface PathPoint {
  x: number;
  y: number;
  z: number;
  fade: number;
  minutes: number;
  /** 1 is the full slim width. 0 draws that sample as a point. */
  taper?: number;
}

/** One continuous run. A date-line jump starts a new run. */
export function pathRuns(points: readonly PathPoint[]): PathPoint[][] {
  const runs: PathPoint[][] = [];
  let run: PathPoint[] = [];
  let prev: PathPoint | null = null;
  for (const point of points) {
    if (prev) {
      const dx = point.x - prev.x;
      const dy = point.y - prev.y;
      const dz = point.z - prev.z;
      const dist = Math.hypot(dx, dy, dz);
      // A minute of station motion is a short step. A long step is a wrap.
      if (dist > 0.22) {
        if (run.length > 1) runs.push(run);
        run = [];
      }
    }
    run.push(point);
    prev = point;
  }
  if (run.length > 1) runs.push(run);
  return runs;
}

/**
 * A band on the globe along one run. Width is in world units
 * (the globe radius is 1), so the track stays a ribbon at any zoom.
 */
export function surfaceRibbon(
  points: readonly PathPoint[],
  halfWidth: number
): {
  positions: Float32Array;
  fades: Float32Array;
  sides: Float32Array;
  indices: Uint32Array;
} | null {
  const count = points.length;
  if (count < 2 || !(halfWidth > 0)) return null;
  const positions = new Float32Array(count * 6);
  const fades = new Float32Array(count * 2);
  const sides = new Float32Array(count * 2);
  const indices = new Uint32Array((count - 1) * 6);
  for (let index = 0; index < count; index += 1) {
    const point = points[index];
    if (!point) continue;
    const prev = points[index === 0 ? 0 : index - 1] ?? point;
    const next = points[index === count - 1 ? index : index + 1] ?? point;
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    let tz = next.z - prev.z;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen;
    ty /= tLen;
    tz /= tLen;
    const radius = Math.hypot(point.x, point.y, point.z) || 1;
    const ux = point.x / radius;
    const uy = point.y / radius;
    const uz = point.z / radius;
    let sx = uy * tz - uz * ty;
    let sy = uz * tx - ux * tz;
    let sz = ux * ty - uy * tx;
    const sLen = Math.hypot(sx, sy, sz) || 1;
    const span = point.taper ?? 1;
    const width = halfWidth * (span > 0 ? span : 0);
    sx = (sx / sLen) * width;
    sy = (sy / sLen) * width;
    sz = (sz / sLen) * width;
    const left = Math.hypot(point.x + sx, point.y + sy, point.z + sz) || 1;
    const right = Math.hypot(point.x - sx, point.y - sy, point.z - sz) || 1;
    const base = index * 6;
    positions[base] = ((point.x + sx) / left) * radius;
    positions[base + 1] = ((point.y + sy) / left) * radius;
    positions[base + 2] = ((point.z + sz) / left) * radius;
    positions[base + 3] = ((point.x - sx) / right) * radius;
    positions[base + 4] = ((point.y - sy) / right) * radius;
    positions[base + 5] = ((point.z - sz) / right) * radius;
    fades[index * 2] = point.fade;
    fades[index * 2 + 1] = point.fade;
    sides[index * 2] = -1;
    sides[index * 2 + 1] = 1;
  }
  let cursor = 0;
  for (let index = 0; index < count - 1; index += 1) {
    const a = index * 2;
    indices[cursor++] = a;
    indices[cursor++] = a + 1;
    indices[cursor++] = a + 2;
    indices[cursor++] = a + 1;
    indices[cursor++] = a + 3;
    indices[cursor++] = a + 2;
  }
  return { positions, fades, sides, indices };
}

/** The sample at or just after this many minutes ahead. */
export function pointAhead(
  points: readonly PathPoint[],
  minutes: number
): PathPoint | null {
  let chosen: PathPoint | null = null;
  for (const point of points) {
    if (point.minutes + 1e-6 < minutes) continue;
    if (!chosen || point.minutes < chosen.minutes) chosen = point;
  }
  return chosen ?? points[points.length - 1] ?? null;
}
