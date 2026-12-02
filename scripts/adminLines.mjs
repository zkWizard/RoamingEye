/**
 * State and province lines for the borders overlay.
 *
 * Built from Natural Earth admin-1 polygons (the same theme as the hover
 * file). An edge is kept only when two different provinces of one country
 * both use it. A coast, a lake shore that belongs to one province, and a
 * national border are drawn by the country file, so they are left out here.
 *
 * The kept edges are chained and simplified with Douglas-Peucker. Vertices
 * stay on the source line. They are not snapped to a degree grid, which is
 * what turned the old extract into staircases.
 */

const MATCH_DECIMALS = 5;
const OUTPUT_DECIMALS = 4;
const MATCH_SCALE = 10 ** MATCH_DECIMALS;
const OUTPUT_SCALE = 10 ** OUTPUT_DECIMALS;

/**
 * @param {unknown} features Admin-1 GeoJSON features (`admin` is the country).
 * @param {number} tolerance Douglas-Peucker tolerance in degrees. Longitude
 *   is scaled by cos(latitude), so one degree is about 111 km on the ground.
 * @returns {number[][]} Flat `[lon, lat, lon, lat, …]` polylines.
 */
export function interiorAdminLines(features, tolerance) {
  assertTolerance(tolerance);
  const edges = sharedInteriorEdges(features);
  const chains = chainEdges(edges);
  return simplifyChains(chains, tolerance);
}

/**
 * Simplify polylines that are already in the flat file format. Used to derive
 * the coarser mesh from the detail mesh, so the coarse vertices are a subset
 * of the detail vertices and a crossfade does not draw a second offset line.
 *
 * @param {ReadonlyArray<ReadonlyArray<number>>} lines
 * @param {number} tolerance
 * @returns {number[][]}
 */
export function simplifyFlatLines(lines, tolerance) {
  assertTolerance(tolerance);
  const chains = [];
  for (const line of lines) {
    if (!Array.isArray(line)) continue;
    const points = [];
    for (let i = 0; i + 1 < line.length; i += 2) {
      const lon = line[i];
      const lat = line[i + 1];
      if (typeof lon !== "number" || typeof lat !== "number") continue;
      if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
      points.push([lon, lat]);
    }
    if (points.length >= 2) chains.push(points);
  }
  return simplifyChains(chains, tolerance);
}

function assertTolerance(tolerance) {
  if (!Number.isFinite(tolerance) || tolerance <= 0) {
    throw new Error("tolerance must be a positive number of degrees");
  }
}

/**
 * Undirected edges whose two owners are different features of one country.
 * @param {unknown} features
 * @returns {Array<[string, string]>}
 */
function sharedInteriorEdges(features) {
  if (!Array.isArray(features)) return [];
  /** @type {Map<string, { country: string, id: number, shared: boolean, conflict: boolean }>} */
  const owners = new Map();
  for (let id = 0; id < features.length; id++) {
    const feature = features[id];
    const country = feature?.properties?.admin;
    const geometry = feature?.geometry;
    if (typeof country !== "string" || country.length === 0 || !geometry) {
      continue;
    }
    const polygons =
      geometry.type === "Polygon"
        ? [geometry.coordinates]
        : geometry.type === "MultiPolygon"
          ? geometry.coordinates
          : [];
    for (const polygon of polygons) {
      if (!Array.isArray(polygon)) continue;
      for (const ring of polygon) addRing(owners, ring, country, id);
    }
  }
  /** @type {Array<[string, string]>} */
  const edges = [];
  for (const [key, rec] of owners) {
    if (!rec.shared || rec.conflict) continue;
    const split = key.indexOf("|");
    edges.push([key.slice(0, split), key.slice(split + 1)]);
  }
  return edges;
}

function addRing(owners, ring, country, id) {
  if (!Array.isArray(ring)) return;
  let prev = null;
  for (const coord of ring) {
    const point = pointKey(coord);
    if (!point) continue;
    if (prev && prev !== point) {
      if (!crossesDateline(prev, point))
        noteEdge(owners, prev, point, country, id);
    }
    prev = point;
  }
}

function noteEdge(owners, a, b, country, id) {
  const key = a < b ? `${a}|${b}` : `${b}|${a}`;
  const rec = owners.get(key);
  if (!rec) {
    owners.set(key, { country, id, shared: false, conflict: false });
    return;
  }
  if (rec.country !== country) rec.conflict = true;
  else if (rec.id !== id) rec.shared = true;
}

function pointKey(coord) {
  if (!Array.isArray(coord)) return null;
  const lon = coord[0];
  const lat = coord[1];
  if (typeof lon !== "number" || typeof lat !== "number") return null;
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
  if (Math.abs(lon) > 180 || Math.abs(lat) > 90) return null;
  const x = Math.round(lon * MATCH_SCALE) / MATCH_SCALE;
  const y = Math.round(lat * MATCH_SCALE) / MATCH_SCALE;
  return `${x.toFixed(MATCH_DECIMALS)},${y.toFixed(MATCH_DECIMALS)}`;
}

function crossesDateline(a, b) {
  const lonA = Number(a.slice(0, a.indexOf(",")));
  const lonB = Number(b.slice(0, b.indexOf(",")));
  return Math.abs(lonA - lonB) > 180;
}

/**
 * Walk degree-2 chains so a line stops at a junction instead of turning onto
 * a different border. Loops (a province surrounded by one neighbour) are kept.
 * @param {Array<[string, string]>} edges
 * @returns {Array<Array<[number, number]>>}
 */
function chainEdges(edges) {
  /** @type {Map<string, Set<string>>} */
  const adj = new Map();
  const link = (a, b) => {
    let next = adj.get(a);
    if (!next) {
      next = new Set();
      adj.set(a, next);
    }
    next.add(b);
  };
  for (const [a, b] of edges) {
    if (a === b) continue;
    link(a, b);
    link(b, a);
  }
  /** @type {Array<Array<[number, number]>>} */
  const lines = [];
  const take = (from, to) => {
    adj.get(from)?.delete(to);
    adj.get(to)?.delete(from);
  };
  const trace = (start) => {
    const first = adj.get(start);
    if (!first) return;
    while (first.size > 0) {
      const next = first.values().next().value;
      if (next === undefined) break;
      /** @type {string[]} */
      const keys = [start];
      take(start, next);
      let current = next;
      keys.push(current);
      while (current !== start) {
        const options = adj.get(current);
        // A junction has more than one unused way. Stop so this border is
        // not joined to the one that only meets it at a corner.
        if (!options || options.size !== 1) break;
        const step = options.values().next().value;
        if (step === undefined) break;
        take(current, step);
        keys.push(step);
        current = step;
      }
      if (keys.length >= 2) lines.push(keys.map(keyToPair));
    }
  };
  const keys = [...adj.keys()];
  for (const key of keys) {
    if ((adj.get(key)?.size ?? 0) !== 2) trace(key);
  }
  for (const key of keys) trace(key);
  return lines;
}

function keyToPair(key) {
  const comma = key.indexOf(",");
  return [Number(key.slice(0, comma)), Number(key.slice(comma + 1))];
}

/**
 * @param {Array<Array<[number, number]>>} chains
 * @param {number} tolerance
 */
function simplifyChains(chains, tolerance) {
  /** @type {number[][]} */
  const lines = [];
  for (const chain of chains) {
    const simplified = roundLine(douglasPeucker(chain, tolerance));
    if (simplified.length >= 4) lines.push(simplified);
  }
  lines.sort(compareLines);
  return lines;
}

function roundLine(points) {
  /** @type {number[]} */
  const out = [];
  let prevLon = NaN;
  let prevLat = NaN;
  for (const [lon, lat] of points) {
    const x = Math.round(lon * OUTPUT_SCALE) / OUTPUT_SCALE;
    const y = Math.round(lat * OUTPUT_SCALE) / OUTPUT_SCALE;
    if (x === prevLon && y === prevLat) continue;
    out.push(x, y);
    prevLon = x;
    prevLat = y;
  }
  return out;
}

function compareLines(a, b) {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return a.length - b.length;
}

/**
 * Douglas-Peucker. Distance is measured with longitude scaled by the cosine
 * of the chord's latitude, so the tolerance is a ground distance.
 * @param {Array<[number, number]>} points
 * @param {number} tolerance
 * @returns {Array<[number, number]>}
 */
function douglasPeucker(points, tolerance) {
  const n = points.length;
  if (n <= 2) return points.slice();
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  /** @type {Array<[number, number]>} */
  const stack = [[0, n - 1]];
  while (stack.length > 0) {
    const range = stack.pop();
    if (!range) break;
    const [start, end] = range;
    let maxDist = 0;
    let index = -1;
    for (let i = start + 1; i < end; i++) {
      const dist = groundDistance(points[i], points[start], points[end]);
      if (dist > maxDist) {
        maxDist = dist;
        index = i;
      }
    }
    if (index !== -1 && maxDist > tolerance) {
      keep[index] = 1;
      stack.push([start, index], [index, end]);
    }
  }
  /** @type {Array<[number, number]>} */
  const out = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(points[i]);
  return out;
}

function groundDistance(point, a, b) {
  const midLat = (a[1] + b[1]) * 0.5;
  const cos = Math.cos((midLat * Math.PI) / 180);
  const ax = a[0] * cos;
  const ay = a[1];
  const bx = b[0] * cos;
  const by = b[1];
  const px = point[0] * cos;
  const py = point[1];
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - ax, py - ay);
  const t = ((px - ax) * dx + (py - ay) * dy) / len2;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
