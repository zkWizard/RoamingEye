import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  Object3D,
  ShaderMaterial,
  Vector2,
  Vector3,
  type ColorRepresentation,
} from "three";
import { geodeticLatLngToVector3 } from "../lib/geo";

/**
 * Political lines have to read on forest green, desert tan, snow, and the
 * black ocean of a land-masked layer. A one-pixel WebGL line cannot grow a
 * halo (the width is ignored), so each segment is a screen-space quad: a
 * light core with a dark edge, a few pixels wide at any zoom.
 */

export interface HaloStyle {
  widthPx: number;
  core: ColorRepresentation;
  halo: ColorRepresentation;
  /**
   * How solid the dark edge is (0 to 1). Omitted lines keep the shared
   * default, which is enough for a coloured stroke and too faint for a
   * light line on bright land.
   */
  casing?: number;
}

/** Shared halo edge. Plates and time zones leave casing unset. */
export const DEFAULT_HALO_CASING = 0.5;

/** Clamp a caller casing so a line cannot turn solid black or vanish. */
export function haloCasingStrength(casing: number | undefined): number {
  if (typeof casing !== "number" || !Number.isFinite(casing)) {
    return DEFAULT_HALO_CASING;
  }
  return Math.min(0.92, Math.max(0.35, casing));
}

const VERTEX = /* glsl */ `
  attribute vec3 start;
  attribute vec3 end;
  attribute float side;
  attribute float along;
  uniform float uWidth;
  uniform vec2 uResolution;
  varying float vAcross;
  varying float vAlong;
  varying float vSeg;
  varying float vFacing;
  void main() {
    vec4 clipA = projectionMatrix * modelViewMatrix * vec4(start, 1.0);
    vec4 clipB = projectionMatrix * modelViewMatrix * vec4(end, 1.0);
    vec2 ndcA = clipA.xy / clipA.w;
    vec2 ndcB = clipB.xy / clipB.w;
    vec2 dir = ndcB - ndcA;
    vec2 px = vec2(2.0 / max(uResolution.x, 1.0), 2.0 / max(uResolution.y, 1.0));
    vec2 dirPx = dir / px;
    float segPx = length(dirPx);
    vec2 alongDir = segPx < 0.25 ? vec2(1.0, 0.0) : dirPx / segPx;
    vec2 nrm = vec2(-alongDir.y, alongDir.x);
    // Half the stroke, plus a fringe so the antialias has pixels to land in.
    float reach = max(uWidth, 0.5) * 0.5 + 1.35;
    float across = side * reach;
    float alongPx = mix(-reach, segPx + reach, along);
    float onSeg = clamp(alongPx, 0.0, max(segPx, 0.001));
    float t = segPx < 0.25 ? along : onSeg / segPx;
    vec4 clip = mix(clipA, clipB, clamp(t, 0.0, 1.0));
    vec2 shiftPx = nrm * across + alongDir * (alongPx - onSeg);
    gl_Position = vec4(clip.xy + shiftPx * px * clip.w, clip.z, clip.w);
    vAcross = across;
    vAlong = alongPx;
    vSeg = segPx;
    vec3 world = mix(start, end, clamp(t, 0.0, 1.0));
    vFacing = dot(normalize(world), normalize(cameraPosition));
  }
`;

const FRAGMENT = /* glsl */ `
  varying float vAcross;
  varying float vAlong;
  varying float vSeg;
  varying float vFacing;
  uniform float uWidth;
  uniform vec3 uCore;
  uniform vec3 uHalo;
  uniform float uOpacity;
  uniform float uCasing;
  void main() {
    if (uOpacity < 0.02 || vFacing < 0.02) discard;
    float dist = abs(vAcross);
    if (vAlong < 0.0) dist = length(vec2(vAlong, vAcross));
    else if (vAlong > vSeg) dist = length(vec2(vAlong - vSeg, vAcross));
    // One device pixel of softness at any pixel ratio. fwidth is in CSS
    // pixels per fragment, so a 3x screen keeps a crisp edge.
    float aa = max(fwidth(dist), 0.45);
    float haloR = max(uWidth, 0.5) * 0.5;
    float coreR = haloR * 0.42;
    float haloA = 1.0 - smoothstep(haloR - aa, haloR + aa, dist);
    float coreA = 1.0 - smoothstep(coreR - aa, coreR + aa, dist);
    if (haloA < 0.02) discard;
    vec3 color = mix(uHalo, uCore, coreA);
    float edge = clamp(uCasing, 0.35, 0.92);
    float alpha = haloA * mix(edge, 0.92, coreA) * uOpacity;
    gl_FragColor = vec4(color, alpha);
  }
`;

const CORNERS: ReadonlyArray<readonly [number, number]> = [
  [-1, 0],
  [1, 0],
  [-1, 1],
  [-1, 1],
  [1, 0],
  [1, 1],
];

/** A chord longer than this is an antimeridian jump, not a border. */
const MAX_SEGMENT_ANGLE = 0.35;
/** Split a long edge so the stroke follows the curve instead of cutting a chord. */
const MAX_STEP = 0.055;

/** Unit-vector slerp. three r187 dropped Vector3.slerp. */
function place(
  out: Vector3,
  from: Vector3,
  to: Vector3,
  t: number,
  angle: number,
  sinAngle: number,
  radius: number
): void {
  const w1 = Math.sin((1 - t) * angle) / sinAngle;
  const w2 = Math.sin(t * angle) / sinAngle;
  out.set(
    (from.x * w1 + to.x * w2) * radius,
    (from.y * w1 + to.y * w2) * radius,
    (from.z * w1 + to.z * w2) * radius
  );
}

export function haloLineMesh(
  polylines: ReadonlyArray<ReadonlyArray<readonly [number, number]>>,
  radius: number,
  style: HaloStyle
): Mesh | null {
  const starts: number[] = [];
  const ends: number[] = [];
  const sides: number[] = [];
  const alongs: number[] = [];
  const a = new Vector3();
  const b = new Vector3();
  const dirA = new Vector3();
  const dirB = new Vector3();
  const startV = new Vector3();
  const endV = new Vector3();

  const pushSegment = (): void => {
    for (const [side, along] of CORNERS) {
      starts.push(startV.x, startV.y, startV.z);
      ends.push(endV.x, endV.y, endV.z);
      sides.push(side);
      alongs.push(along);
    }
  };

  for (const line of polylines) {
    for (let i = 0; i + 1 < line.length; i++) {
      const p = line[i];
      const q = line[i + 1];
      if (!p || !q) continue;
      a.copy(geodeticLatLngToVector3(p[1], p[0], radius));
      b.copy(geodeticLatLngToVector3(q[1], q[0], radius));
      const angle = a.angleTo(b);
      if (angle > MAX_SEGMENT_ANGLE || angle < 1e-5) continue;
      dirA.copy(a).normalize();
      dirB.copy(b).normalize();
      const steps = Math.max(1, Math.ceil(angle / MAX_STEP));
      const sinAngle = Math.sin(angle);
      for (let step = 0; step < steps; step++) {
        place(startV, dirA, dirB, step / steps, angle, sinAngle, radius);
        place(endV, dirA, dirB, (step + 1) / steps, angle, sinAngle, radius);
        pushSegment();
      }
    }
  }
  if (starts.length === 0) return null;

  const geometry = new BufferGeometry();
  // three r187 skips a draw when the geometry has no position attribute
  // (the draw range stays infinite). The shader reads start and end.
  geometry.setAttribute("position", new Float32BufferAttribute(starts, 3));
  geometry.setAttribute("start", new Float32BufferAttribute(starts, 3));
  geometry.setAttribute("end", new Float32BufferAttribute(ends, 3));
  geometry.setAttribute("side", new Float32BufferAttribute(sides, 1));
  geometry.setAttribute("along", new Float32BufferAttribute(alongs, 1));

  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    // The stroke is a screen-space ribbon. Testing depth against the globe
    // punches holes through the middle of a long edge. The facing test in
    // the shader hides the far side instead.
    depthTest: false,
    side: DoubleSide,
    toneMapped: false,
    uniforms: {
      uWidth: { value: style.widthPx },
      uResolution: {
        value: new Vector2(
          typeof window === "undefined" ? 1 : window.innerWidth,
          typeof window === "undefined" ? 1 : window.innerHeight
        ),
      },
      uCore: { value: new Color(style.core) },
      uHalo: { value: new Color(style.halo) },
      uOpacity: { value: 1 },
      uCasing: { value: haloCasingStrength(style.casing) },
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  });

  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  // Imagery tiles are transparent and arrive later, so equal render order
  // paints them over these lines. Stay above the tiles and under markers.
  mesh.renderOrder = 2;
  return mesh;
}

export function setHaloResolution(
  object: Object3D,
  width: number,
  height: number
): void {
  object.traverse((child) => {
    const material = (child as Mesh).material;
    if (material instanceof ShaderMaterial && material.uniforms.uResolution) {
      material.uniforms.uResolution.value.set(width, height);
    }
  });
}

/** Fade one line mesh. Below a hair of opacity it stops drawing. */
export function setHaloOpacity(object: Object3D, opacity: number): void {
  const shown = opacity > 0.02;
  object.traverse((child) => {
    const material = (child as Mesh).material;
    if (material instanceof ShaderMaterial && material.uniforms.uOpacity) {
      material.uniforms.uOpacity.value = opacity;
      child.visible = shown;
    }
  });
}
