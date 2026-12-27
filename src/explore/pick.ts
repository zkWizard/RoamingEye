/**
 * Which storm and which fire are worth a chip. Pure. The loaders pass
 * in rows the app already fetched.
 */

export interface StormSeed {
  name: string;
  lat: number;
  lon: number;
  classification: string;
  intensityKnots: number | null;
}

export interface FirePoint {
  lat: number;
  lon: number;
}

export interface NamedFire {
  name: string;
  lat: number;
  lon: number;
  acres: number | null;
}

export interface FirePick {
  lat: number;
  lon: number;
  count: number;
  name: string | null;
}

function finitePoint(lat: number, lon: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lon);
}

/** The strongest storm with a real position. Knots break a tie. */
export function leadStorm<T extends StormSeed>(storms: readonly T[]): T | null {
  let best: T | null = null;
  let bestKnots = -1;
  for (const storm of storms) {
    if (!finitePoint(storm.lat, storm.lon)) continue;
    const knots =
      storm.intensityKnots !== null && Number.isFinite(storm.intensityKnots)
        ? storm.intensityKnots
        : 0;
    if (!best || knots > bestKnots) {
      best = storm;
      bestKnots = knots;
    }
  }
  return best;
}

function wrapLon(lon: number): number {
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  return Object.is(wrapped, -0) ? 0 : wrapped;
}

/**
 * The busiest cell of hot spots. `minCount` drops a handful of pixels
 * that would not read as a fire from orbit.
 */
export function hottestCluster(
  points: readonly FirePoint[],
  cellDeg = 12,
  minCount = 40
): { lat: number; lon: number; count: number } | null {
  const cells = new Map<string, number>();
  for (const point of points) {
    if (!finitePoint(point.lat, point.lon)) continue;
    const lon = wrapLon(point.lon);
    const col = Math.floor((lon + 180) / cellDeg);
    const row = Math.floor((point.lat + 90) / cellDeg);
    const key = `${col}:${row}`;
    cells.set(key, (cells.get(key) ?? 0) + 1);
  }
  let bestKey = "";
  let bestCount = 0;
  for (const [key, count] of cells) {
    if (count > bestCount) {
      bestKey = key;
      bestCount = count;
    }
  }
  if (bestCount < minCount || !bestKey) return null;
  const [colText, rowText] = bestKey.split(":");
  const col = Number(colText);
  const row = Number(rowText);
  const lon = wrapLon(-180 + (col + 0.5) * cellDeg);
  const lat = Math.min(90, Math.max(-90, -90 + (row + 0.5) * cellDeg));
  return { lat, lon, count: bestCount };
}

function usableName(name: string): boolean {
  const trimmed = name.trim();
  if (trimmed.length < 2) return false;
  if (/^(unknown|unk|n\/a|none)$/i.test(trimmed)) return false;
  return true;
}

function largestNamed(
  named: readonly NamedFire[],
  minAcres: number
): NamedFire | null {
  let best: NamedFire | null = null;
  let acres = minAcres - 1;
  for (const fire of named) {
    if (!usableName(fire.name) || !finitePoint(fire.lat, fire.lon)) continue;
    const size =
      fire.acres !== null && Number.isFinite(fire.acres) ? fire.acres : 0;
    if (size < minAcres || size <= acres) continue;
    best = fire;
    acres = size;
  }
  return best;
}

/**
 * One fire chip. A very large named fire wins, unless a whole region
 * is lit. Otherwise the busiest cluster, then a smaller named fire.
 */
export function pickFire(
  points: readonly FirePoint[],
  named: readonly NamedFire[]
): FirePick | null {
  const cluster = hottestCluster(points);
  const large = largestNamed(named, 20_000);
  if (large && (!cluster || cluster.count < 200)) {
    return {
      lat: large.lat,
      lon: large.lon,
      count: 0,
      name: large.name.trim(),
    };
  }
  if (cluster) return { ...cluster, name: null };
  const smaller = largestNamed(named, 1_000);
  if (!smaller) return null;
  return {
    lat: smaller.lat,
    lon: smaller.lon,
    count: 0,
    name: smaller.name.trim(),
  };
}

/**
 * The cluster aim is the middle of a 12 degree cell, which can fall on
 * water even when the hot spots are on land. Move that aim onto the land
 * fires in the same cell so the chip can name the country. A named fire
 * stays where it was picked. If that named spot is off land, drop it.
 */
export function landFireAim(
  pick: FirePick,
  points: readonly FirePoint[],
  onLand: (lat: number, lon: number) => boolean,
  cellDeg = 12
): FirePick | null {
  if (pick.name) return onLand(pick.lat, pick.lon) ? pick : null;
  if (onLand(pick.lat, pick.lon)) return pick;
  const lon = wrapLon(pick.lon);
  const col = Math.floor((lon + 180) / cellDeg);
  const row = Math.floor((pick.lat + 90) / cellDeg);
  let latSum = 0;
  let lonSum = 0;
  let count = 0;
  let nearest: FirePoint | null = null;
  let nearestGap = Number.POSITIVE_INFINITY;
  for (const point of points) {
    if (!finitePoint(point.lat, point.lon)) continue;
    const pointLon = wrapLon(point.lon);
    const pointCol = Math.floor((pointLon + 180) / cellDeg);
    const pointRow = Math.floor((point.lat + 90) / cellDeg);
    if (pointCol !== col || pointRow !== row) continue;
    if (!onLand(point.lat, point.lon)) continue;
    latSum += point.lat;
    lonSum += pointLon;
    count += 1;
    const gap = (point.lat - pick.lat) ** 2 + (pointLon - lon) ** 2;
    if (gap < nearestGap) {
      nearestGap = gap;
      nearest = { lat: point.lat, lon: pointLon };
    }
  }
  if (count === 0 || !nearest) return null;
  const lat = latSum / count;
  const meanLon = lonSum / count;
  if (onLand(lat, meanLon)) return { ...pick, lat, lon: meanLon };
  return { ...pick, lat: nearest.lat, lon: nearest.lon };
}
