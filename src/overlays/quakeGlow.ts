import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Object3D,
  Points,
  ShaderMaterial,
} from "three";
import { geodeticLatLngToVector3 } from "../lib/geo";
import { DEPTH_CLASS_COLORS, depthClass } from "../lib/earthquakes";
import {
  answerMarkerPx,
  answerRingPx,
  biggestQuakeIndex,
  quakePulses,
} from "../ask/quakeMarkers";

/**
 * Glowing marks for the quakes an answer counted.
 *
 * One point cloud, plus a single ring on the biggest event. The pulse is a
 * shader uniform, written once a frame, so a fresh quake breathes without a
 * per-marker object.
 *
 * The disc keeps a white core, the depth colour, and a dark rim. The core
 * reads on a dark sea. The rim reads on bright land and cloud.
 */

export interface GlowQuake {
  lat: number;
  lon: number;
  depthKm: number;
  magnitude: number;
  time: number;
}

export interface QuakeGlowHandle<T> {
  readonly points: Points;
  readonly ring: Points;
  readonly quakes: readonly T[];
  tick(nowMs: number): void;
  dispose(): void;
}

const VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aPulse;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vPulseOn;
  varying float vWave;
  void main() {
    vColor = aColor;
    vPulseOn = aPulse;
    vWave = 0.5 + 0.5 * sin(uTime * 1.7);
    float scale = mix(1.0, 0.88 + 0.24 * vWave, aPulse);
    gl_PointSize = aSize * uPixelRatio * scale;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DISC_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vPulseOn;
  varying float vWave;
  void main() {
    vec2 p = gl_PointCoord - vec2(0.5);
    float d = length(p) * 2.0;
    if (d > 1.0) discard;
    float core = smoothstep(0.28, 0.02, d);
    float body = smoothstep(0.62, 0.16, d);
    float rim = smoothstep(0.48, 0.66, d) * smoothstep(0.9, 0.68, d);
    float halo = smoothstep(1.0, 0.62, d);
    vec3 rgb = mix(vColor, vec3(1.0), core);
    rgb = mix(rgb, vec3(0.02, 0.025, 0.04), rim);
    float alpha = max(body, rim * 0.92);
    alpha = max(alpha, halo * 0.34);
    alpha *= mix(1.0, 0.72 + 0.28 * vWave, vPulseOn);
    if (alpha < 0.03) discard;
    gl_FragColor = vec4(rgb, alpha);
    #include <colorspace_fragment>
  }
`;

const RING_FRAGMENT = /* glsl */ `
  void main() {
    float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
    float band = smoothstep(0.68, 0.8, d) * smoothstep(1.0, 0.86, d);
    if (band < 0.03) discard;
    float lip = smoothstep(0.84, 0.98, d);
    vec3 rgb = mix(vec3(1.0), vec3(0.02, 0.03, 0.05), lip);
    gl_FragColor = vec4(rgb, band * 0.85);
    #include <colorspace_fragment>
  }
`;

function pixelRatio(): number {
  if (typeof window === "undefined") return 1;
  const ratio = window.devicePixelRatio || 1;
  return Math.min(ratio, 2);
}

function makeMaterial(fragment: string, ratio: number): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: ratio },
    },
    vertexShader: VERTEX,
    fragmentShader: fragment,
  });
}

/**
 * Build the glow and the ring. Returns null when there is nothing to draw.
 * `quakes` stays in the same order, so a hover index still matches.
 */
export function mountQuakeGlow<T extends GlowQuake>(
  parent: Object3D,
  quakes: readonly T[],
  radius: number,
  nowMs: number
): QuakeGlowHandle<T> | null {
  if (quakes.length === 0) return null;
  const ratio = pixelRatio();
  const positions: number[] = [];
  const colors: number[] = [];
  const sizes: number[] = [];
  const pulses: number[] = [];
  const color = new Color();
  for (const quake of quakes) {
    const at = geodeticLatLngToVector3(quake.lat, quake.lon, radius);
    positions.push(at.x, at.y, at.z);
    color.set(DEPTH_CLASS_COLORS[depthClass(quake.depthKm)]);
    colors.push(color.r, color.g, color.b);
    sizes.push(answerMarkerPx(quake.magnitude));
    pulses.push(quakePulses(quake.time, nowMs) ? 1 : 0);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("aColor", new Float32BufferAttribute(colors, 3));
  geometry.setAttribute("aSize", new Float32BufferAttribute(sizes, 1));
  geometry.setAttribute("aPulse", new Float32BufferAttribute(pulses, 1));
  const disc = makeMaterial(DISC_FRAGMENT, ratio);
  const points = new Points(geometry, disc);
  points.renderOrder = 2;
  points.frustumCulled = false;

  const biggest = biggestQuakeIndex(quakes.map((quake) => quake.magnitude));
  const ringGeometry = new BufferGeometry();
  const ringAt = biggest * 3;
  ringGeometry.setAttribute(
    "position",
    new Float32BufferAttribute(
      [
        positions[ringAt] ?? 0,
        positions[ringAt + 1] ?? 0,
        positions[ringAt + 2] ?? 0,
      ],
      3
    )
  );
  ringGeometry.setAttribute("aColor", new Float32BufferAttribute([1, 1, 1], 3));
  ringGeometry.setAttribute(
    "aSize",
    new Float32BufferAttribute(
      [answerRingPx(quakes[biggest]?.magnitude ?? 0)],
      1
    )
  );
  ringGeometry.setAttribute("aPulse", new Float32BufferAttribute([0], 1));
  const ringMaterial = makeMaterial(RING_FRAGMENT, ratio);
  const ring = new Points(ringGeometry, ringMaterial);
  ring.renderOrder = 3;
  ring.frustumCulled = false;

  parent.add(points);
  parent.add(ring);

  return {
    points,
    ring,
    quakes,
    tick(now: number) {
      const next = pixelRatio();
      disc.uniforms.uTime!.value = now * 0.001;
      if (disc.uniforms.uPixelRatio!.value !== next) {
        disc.uniforms.uPixelRatio!.value = next;
        ringMaterial.uniforms.uPixelRatio!.value = next;
      }
    },
    dispose() {
      points.removeFromParent();
      ring.removeFromParent();
      geometry.dispose();
      ringGeometry.dispose();
      disc.dispose();
      ringMaterial.dispose();
    },
  };
}
