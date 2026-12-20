import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
  Vector2,
  Vector3,
  type ColorRepresentation,
} from "three";
import { geodeticLatLngToVector3 } from "../lib/geo";
import { smoothCurrentPath, type PathSample } from "./path";

const VERTEX = /* glsl */ `
  attribute vec3 start;
  attribute vec3 end;
  attribute float side;
  attribute float along;
  attribute float pathAlong;
  uniform float uWidth;
  uniform vec2 uResolution;
  varying float vAcross;
  varying float vAlong;
  varying float vSeg;
  varying float vFacing;
  varying float vPath;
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
    float reach = max(uWidth, 0.5) * 0.5 + 2.4;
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
    vPath = pathAlong;
    vec3 world = mix(start, end, clamp(t, 0.0, 1.0));
    vFacing = dot(normalize(world), normalize(cameraPosition));
  }
`;

const FRAGMENT = /* glsl */ `
  varying float vAcross;
  varying float vAlong;
  varying float vSeg;
  varying float vFacing;
  varying float vPath;
  uniform float uWidth;
  uniform vec3 uCore;
  uniform vec3 uGlow;
  uniform float uTime;
  uniform float uOpacity;
  void main() {
    if (uOpacity < 0.02 || vFacing < 0.02) discard;
    float dist = abs(vAcross);
    if (vAlong < 0.0) dist = length(vec2(vAlong, vAcross));
    else if (vAlong > vSeg) dist = length(vec2(vAlong - vSeg, vAcross));
    float halfW = max(uWidth, 0.5) * 0.5;
    float glow = exp(-dist * dist / max(halfW * halfW * 1.35, 0.4));
    float core = exp(-dist * dist / max(halfW * halfW * 0.22, 0.12));
    float pulse = 0.62 + 0.38 * sin(vPath * 18.0 - uTime * 2.4);
    vec3 color = mix(uGlow, uCore, core);
    float alpha = (glow * 0.55 + core * 0.7) * pulse * uOpacity;
    if (alpha < 0.02) discard;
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

export interface GlowLineStyle {
  widthPx: number;
  core: ColorRepresentation;
  glow: ColorRepresentation;
}

function placeOnSphere(
  sample: PathSample,
  radius: number,
  out: Vector3
): Vector3 {
  return out.copy(geodeticLatLngToVector3(sample.lat, sample.lon, radius));
}

/** Screen-space glowing ribbon for one or more currents. */
export function glowLineMesh(
  paths: ReadonlyArray<ReadonlyArray<readonly [number, number]>>,
  radius: number,
  style: GlowLineStyle
): { mesh: Mesh; samples: PathSample[][] } | null {
  const starts: number[] = [];
  const ends: number[] = [];
  const sides: number[] = [];
  const alongs: number[] = [];
  const pathAlongs: number[] = [];
  const samples: PathSample[][] = [];
  const a = new Vector3();
  const b = new Vector3();

  for (const path of paths) {
    const smooth = smoothCurrentPath(path, 8);
    samples.push(smooth);
    const last = Math.max(1, smooth.length - 1);
    for (let i = 0; i + 1 < smooth.length; i++) {
      placeOnSphere(smooth[i]!, radius, a);
      placeOnSphere(smooth[i + 1]!, radius, b);
      if (a.distanceToSquared(b) < 1e-10) continue;
      const pathAlong = i / last;
      for (const [side, along] of CORNERS) {
        starts.push(a.x, a.y, a.z);
        ends.push(b.x, b.y, b.z);
        sides.push(side);
        alongs.push(along);
        pathAlongs.push(pathAlong);
      }
    }
  }
  if (starts.length === 0) return null;

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(starts, 3));
  geometry.setAttribute("start", new Float32BufferAttribute(starts, 3));
  geometry.setAttribute("end", new Float32BufferAttribute(ends, 3));
  geometry.setAttribute("side", new Float32BufferAttribute(sides, 1));
  geometry.setAttribute("along", new Float32BufferAttribute(alongs, 1));
  geometry.setAttribute("pathAlong", new Float32BufferAttribute(pathAlongs, 1));

  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: DoubleSide,
    toneMapped: false,
    blending: AdditiveBlending,
    uniforms: {
      uWidth: { value: style.widthPx },
      uResolution: {
        value: new Vector2(
          typeof window === "undefined" ? 1 : window.innerWidth,
          typeof window === "undefined" ? 1 : window.innerHeight
        ),
      },
      uCore: { value: new Color(style.core) },
      uGlow: { value: new Color(style.glow) },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  });

  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return { mesh, samples };
}

export function setGlowResolution(
  mesh: Mesh,
  width: number,
  height: number
): void {
  const material = mesh.material;
  if (material instanceof ShaderMaterial && material.uniforms.uResolution) {
    material.uniforms.uResolution.value.set(width, height);
  }
}

export function setGlowTime(mesh: Mesh, time: number): void {
  const material = mesh.material;
  if (material instanceof ShaderMaterial && material.uniforms.uTime) {
    material.uniforms.uTime.value = time;
  }
}

export function setGlowOpacity(mesh: Mesh, opacity: number): void {
  const material = mesh.material;
  if (material instanceof ShaderMaterial && material.uniforms.uOpacity) {
    material.uniforms.uOpacity.value = opacity;
  }
  mesh.visible = opacity > 0.02;
}
