import {
  CircleGeometry,
  FrontSide,
  Mesh,
  MultiplyBlending,
  ShaderMaterial,
} from "three";
import { placeOnEllipsoid } from "./buildingExtrude";

/**
 * A dark disc on the ground under the buildings.
 *
 * The close-up satellite photo is drawn by the terrain tiles, and that shader
 * is not rewritten here: changing it would also change the daytime picture.
 * This disc multiplies the photo only while the sun is down, and it is hidden
 * in daylight so the day view stays the same. Buildings are closer to the
 * camera, so they cover the disc and their windows stay as they are.
 *
 * Black Marble cannot light one street (a pixel is tens of kilometres), so
 * the street lamps are a separate mesh from the same road lines.
 */

const NIGHT_TINT = "vec3(0.03, 0.04, 0.12)";

export function createNightGround(): {
  mesh: Mesh;
  material: ShaderMaterial;
} {
  const material = new ShaderMaterial({
    uniforms: {
      uBase: { value: 0 },
      uHeightScale: { value: 1 },
      uNight: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    // three.js only applies MultiplyBlending when this is set.
    premultipliedAlpha: true,
    toneMapped: false,
    side: FrontSide,
    blending: MultiplyBlending,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
    vertexShader: /* glsl */ `
varying vec2 vUv;
uniform float uBase;
uniform float uHeightScale;
void main() {
  vec3 lifted = vec3(position.x, position.y, uBase * uHeightScale + 2.0);
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(lifted, 1.0);
}
`,
    fragmentShader: /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uNight;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float edge = 1.0 - smoothstep(0.72, 1.0, length(p));
  float amt = clamp(uNight, 0.0, 1.0) * edge;
  vec3 factor = mix(vec3(1.0), ${NIGHT_TINT}, amt);
  gl_FragColor = vec4(factor, 1.0);
}
`,
  });
  const mesh = new Mesh(new CircleGeometry(1, 48), material);
  mesh.name = "city-night-ground";
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.visible = false;
  return { mesh, material };
}

/** Cover the streets in view, and fade before a hard circle at the horizon. */
export function nightGroundRadius(
  obliqueMpp: number,
  viewportHeightPx: number
): number {
  const span = Math.max(0, obliqueMpp) * Math.max(1, viewportHeightPx) * 10;
  return Math.min(40000, Math.max(8000, span));
}

export function placeNightGround(
  mesh: Mesh,
  lat: number,
  lon: number,
  radius: number
): void {
  mesh.scale.set(radius, radius, 1);
  placeOnEllipsoid(mesh, lat, lon);
}
