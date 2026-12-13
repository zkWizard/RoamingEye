import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  FrontSide,
  ShaderMaterial,
  Uint32BufferAttribute,
} from "three";

/**
 * Street-light glow along OpenMapTiles road centerlines.
 *
 * One mesh per tile, additive, so the draw stays with the building tile
 * instead of one lamp per block. Nothing is downloaded: the lines are already
 * in the building vector tile.
 */

export interface RoadGlow {
  /** Metres from the centerline to the edge of the glow. */
  halfWidth: number;
  /** Brightness, before the dusk ramp. */
  gain: number;
}

const GLOW: Record<string, RoadGlow> = {
  motorway: { halfWidth: 22, gain: 0.72 },
  trunk: { halfWidth: 18, gain: 0.62 },
  primary: { halfWidth: 16, gain: 0.55 },
  secondary: { halfWidth: 13, gain: 0.46 },
  tertiary: { halfWidth: 11, gain: 0.4 },
  minor: { halfWidth: 10, gain: 0.36 },
  residential: { halfWidth: 10, gain: 0.36 },
  busway: { halfWidth: 9, gain: 0.3 },
  service: { halfWidth: 6, gain: 0.2 },
  pedestrian: { halfWidth: 4.5, gain: 0.14 },
};

/** Null when this line should stay dark (a tunnel, a railway, an unknown class). */
export function roadGlow(
  className: unknown,
  brunnel: unknown
): RoadGlow | null {
  if (brunnel === "tunnel") return null;
  if (typeof className !== "string") return null;
  const glow = GLOW[className];
  if (!glow) return null;
  // A bridge is a deck, not a wide carpet of light.
  if (brunnel === "bridge") {
    return {
      halfWidth: Math.round(glow.halfWidth * 0.55 * 10) / 10,
      gain: Math.round(glow.gain * 0.7 * 100) / 100,
    };
  }
  return glow;
}

export interface RoadPoint {
  east: number;
  north: number;
  base: number;
}

export interface RibbonVert {
  east: number;
  north: number;
  base: number;
  side: number;
  gain: number;
  along: number;
}

/** Drop points that sit on top of each other. The last point is always kept. */
export function decimateRoad(
  points: readonly RoadPoint[],
  minMetres: number
): RoadPoint[] {
  if (points.length === 0) return [];
  const min2 = minMetres * minMetres;
  const out: RoadPoint[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const prev = out[out.length - 1];
    const p = points[i];
    const de = p.east - prev.east;
    const dn = p.north - prev.north;
    if (i === points.length - 1 || de * de + dn * dn >= min2) out.push(p);
  }
  return out;
}

/**
 * A flat ribbon around each segment. Corners overlap on purpose: additive
 * blending makes a crossing a little brighter, which reads as a junction.
 */
export function roadRibbon(
  points: readonly RoadPoint[],
  halfWidth: number,
  gain: number
): { verts: RibbonVert[]; indices: number[] } | null {
  const line = decimateRoad(points, 8);
  if (line.length < 2 || !(halfWidth > 0) || !(gain > 0)) return null;
  const verts: RibbonVert[] = [];
  const indices: number[] = [];
  let along = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i];
    const b = line[i + 1];
    const de = b.east - a.east;
    const dn = b.north - a.north;
    const len = Math.hypot(de, dn);
    if (!(len > 0.4)) continue;
    const leftEast = -dn / len;
    const leftNorth = de / len;
    const base = verts.length;
    const push = (p: RoadPoint, side: number, dist: number) => {
      verts.push({
        east: p.east + leftEast * halfWidth * side,
        north: p.north + leftNorth * halfWidth * side,
        base: p.base,
        side,
        gain,
        along: dist,
      });
    };
    push(a, 1, along);
    push(a, -1, along);
    push(b, 1, along + len);
    push(b, -1, along + len);
    indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    along += len;
  }
  if (verts.length === 0) return null;
  return { verts, indices };
}

const DEG2RAD = Math.PI / 180;
const EARTH_M = 6_371_000;

function enu(
  latDeg: number,
  lonDeg: number,
  refLat: number,
  refLon: number
): { east: number; north: number } {
  const north = (latDeg - refLat) * DEG2RAD * EARTH_M;
  const east =
    (lonDeg - refLon) * DEG2RAD * EARTH_M * Math.cos(refLat * DEG2RAD);
  return { east, north };
}

export interface StreetLine {
  lat: number;
  lon: number;
  base: number;
  glow: RoadGlow;
}

/** One merged ribbon for every road in a tile. */
export function buildStreetGeometry(
  lines: readonly { points: readonly StreetLine[] }[],
  tileLat: number,
  tileLon: number
): BufferGeometry | null {
  const positions: number[] = [];
  const bases: number[] = [];
  const sides: number[] = [];
  const gains: number[] = [];
  const alongs: number[] = [];
  const indices: number[] = [];

  for (const line of lines) {
    if (line.points.length < 2) continue;
    const glow = line.points[0].glow;
    const plan: RoadPoint[] = line.points.map((p) => {
      const local = enu(p.lat, p.lon, tileLat, tileLon);
      return { east: local.east, north: local.north, base: p.base };
    });
    const ribbon = roadRibbon(plan, glow.halfWidth, glow.gain);
    if (!ribbon) continue;
    const offset = positions.length / 3;
    for (const v of ribbon.verts) {
      positions.push(v.east, v.north, 0);
      bases.push(v.base);
      sides.push(v.side);
      gains.push(v.gain);
      alongs.push(v.along);
    }
    for (const index of ribbon.indices) indices.push(index + offset);
  }

  if (positions.length === 0) return null;
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("aBase", new Float32BufferAttribute(bases, 1));
  geometry.setAttribute("aSide", new Float32BufferAttribute(sides, 1));
  geometry.setAttribute("aGain", new Float32BufferAttribute(gains, 1));
  geometry.setAttribute("aAlong", new Float32BufferAttribute(alongs, 1));
  geometry.setIndex(new Uint32BufferAttribute(indices, 1));
  geometry.computeBoundingSphere();
  if (geometry.boundingSphere) geometry.boundingSphere.radius += 800;
  return geometry;
}

/**
 * Pools of warm light along the ribbon, with a wide dim spill so the street
 * reads as lit between the lamps. `uNight` is the dusk ramp.
 */
export function createStreetMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uHeightScale: { value: 1 },
      uNight: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: FrontSide,
    blending: AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    vertexShader: /* glsl */ `
attribute float aBase;
attribute float aSide;
attribute float aGain;
attribute float aAlong;
varying float vSide;
varying float vGain;
varying float vAlong;
uniform float uHeightScale;
void main() {
  vec3 lifted = vec3(position.x, position.y, aBase * uHeightScale + 0.7);
  vSide = aSide;
  vGain = aGain;
  vAlong = aAlong;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(lifted, 1.0);
}
`,
    fragmentShader: /* glsl */ `
precision highp float;
varying float vSide;
varying float vGain;
varying float vAlong;
uniform float uNight;
void main() {
  float d = abs(vSide);
  float core = exp(-d * d * 6.0);
  float spill = exp(-d * d * 0.85);
  // About 28 m between lamps. The street never goes fully dark between them.
  float pool = pow(max(0.5 + 0.5 * cos(vAlong * 0.224), 0.0), 2.2);
  float lamp = mix(0.55, 1.0, pool);
  vec3 sodium = vec3(1.15, 0.55, 0.16);
  vec3 led = vec3(0.7, 0.82, 1.05);
  vec3 col = mix(sodium, led, 0.18);
  col *= (core * 1.35 + spill * 0.7) * lamp * vGain * uNight;
  if (max(col.r, max(col.g, col.b)) < 0.004) discard;
  gl_FragColor = vec4(col, 1.0);
}
`,
  });
}
