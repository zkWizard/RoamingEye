import { FrontSide, ShaderMaterial, Vector3 } from "three";
import { facadeGlslConstants } from "./buildingFacade";
import { buildingSunDirection } from "./buildingSun";

/**
 * One material for every footprint. Face shading, window grids, a lighter
 * roof, and night lights come from the fragment shader, so a tile is still
 * a single draw and nothing is downloaded.
 *
 * `uHeightScale` matches the terrain displacement. Ground height is stored
 * unscaled on the vertex (`aBase`) and applied here, so a zoom that changes
 * the exaggeration does not leave the blocks floating.
 *
 * The sun is the real one. After it has set, the same azimuth is lifted just
 * above the horizon so the faces still separate, and a sparse set of windows
 * turns warm.
 *
 * `aFacade` is (wall height in metres, seed 0..1, material kind).
 */
export function createBuildingMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uSunDir: { value: new Vector3().copy(buildingSunDirection()) },
      uHeightScale: { value: 1 },
    },
    side: FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    vertexShader: /* glsl */ `
attribute float aBase;
attribute vec3 aColor;
attribute vec3 aFacade;
varying vec3 vColor;
varying vec3 vLocal;
varying vec3 vFacade;
varying float vExtrude;
uniform float uHeightScale;
void main() {
  // 0.4 m keeps the base off the terrain without a tilt parallax you can see.
  vec3 lifted = vec3(position.x, position.y, position.z + aBase * uHeightScale + 0.4);
  vLocal = lifted;
  vExtrude = position.z;
  vColor = aColor;
  vFacade = aFacade;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(lifted, 1.0);
}
`,
    fragmentShader: /* glsl */ `
precision highp float;
uniform vec3 uSunDir;
uniform mat4 modelViewMatrix;
varying vec3 vColor;
varying vec3 vLocal;
varying vec3 vFacade;
varying float vExtrude;
${facadeGlslConstants()}
float hash12(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
void main() {
  // Face normal in metres, then into view space. Derivatives of a world
  // position flicker: the globe matrix leaves too little precision.
  vec3 nLocal = cross(dFdx(vLocal), dFdy(vLocal));
  float nLen = length(nLocal);
  vec3 nrm = nLocal / max(nLen, 1e-5);
  vec3 n = normalize(mat3(modelViewMatrix) * nrm);
  vec3 up = normalize(mat3(modelViewMatrix) * vec3(0.0, 0.0, 1.0));
  vec3 sun = normalize(mat3(viewMatrix) * uSunDir);
  float elev = dot(sun, up);
  // Real elevation, before the night lift. 1 once the sun is below the horizon.
  float night = 1.0 - smoothstep(-0.06, 0.01, elev);
  if (elev < 0.12) {
    sun = normalize(sun - up * elev + up * 0.34);
  }
  float ndl = dot(n, sun);
  // Wrap so a wall facing away from the sun still has a tone, and the lit face
  // stays clearly lighter. That is what makes a block read as solid.
  float day = clamp(ndl * 0.75 + 0.22, 0.0, 1.0);
  float shade = mix(0.32, 1.16, day);
  vec3 grade = mix(vec3(0.90, 0.94, 1.04), vec3(1.08, 1.02, 0.92), day);
  float roof = smoothstep(0.70, 0.96, nrm.z);
  // Darken the foot of the wall, then a little more in the last couple of metres.
  float ao = mix(0.46, 1.0, smoothstep(0.0, 28.0, vExtrude));
  ao *= mix(0.72, 1.0, smoothstep(0.0, 3.0, vExtrude));
  vec3 color = vColor * shade * grade * ao;
  // Night walls drop so the lit windows can carry the city. Faces still separate.
  color *= mix(1.0, 0.40, night);
  color *= mix(vec3(1.0), vec3(0.80, 0.86, 0.98), night);

  float kind = clamp(vFacade.z, 0.0, 2.0);
  float bay = mix(BAY_BRICK, BAY_CONCRETE, step(0.5, kind));
  bay = mix(bay, BAY_GLASS, step(1.5, kind));
  float kindT = kind * 0.5;
  float insetX = mix(0.30, 0.07, kindT);
  float insetLo = mix(0.24, 0.10, kindT);
  float insetHi = mix(0.22, 0.08, kindT);

  // Along-wall metres. The tangent is horizontal, so a roof (normal up) drops out.
  vec3 tangent = cross(vec3(0.0, 0.0, 1.0), nrm);
  float tLen = max(length(tangent), 1e-4);
  float along = dot(vLocal.xy, tangent.xy) / tLen + vFacade.y * bay;
  vec2 uv = vec2(along / bay, vExtrude / FLOOR_H);
  vec2 fwReal = fwidth(uv);
  vec2 fw = max(min(fwReal, vec2(0.12)), vec2(0.001));
  vec2 f = fract(uv);
  vec2 id = floor(uv);
  float winX = smoothstep(insetX - fw.x, insetX + fw.x, f.x);
  winX *= smoothstep(1.0 - insetX + fw.x, 1.0 - insetX - fw.x, f.x);
  float winY = smoothstep(insetLo - fw.y, insetLo + fw.y, f.y);
  winY *= smoothstep(1.0 - insetHi + fw.y, 1.0 - insetHi - fw.y, f.y);
  // Hide the grid once a cell is only a couple of pixels, so a far zoom does not shimmer.
  float crisp = 1.0 - smoothstep(0.18, 0.55, max(fwReal.x, fwReal.y));
  float belowTop = smoothstep(0.35, 1.15, vFacade.x - vExtrude);
  float opening = winX * winY * belowTop * (1.0 - roof) * crisp;

  vec3 pane = mix(vec3(0.14, 0.15, 0.16), vec3(0.11, 0.17, 0.26), kindT);
  float refl = smoothstep(0.40, 0.92, f.y);
  pane += vec3(0.08, 0.11, 0.14) * refl * (1.0 - night);
  pane *= mix(0.50, 1.12, day);
  pane *= mix(1.0, 0.45, night);
  color = mix(color, pane, opening);

  // Daytime fragments skip the light hash. The branch is the same across a tile.
  if (night > 0.001) {
    float litChance = mix(LIT_BRICK, LIT_CONCRETE, step(0.5, kind));
    litChance = mix(litChance, LIT_GLASS, step(1.5, kind));
    // A few floors stay dark, and a few buildings are mostly asleep.
    float floorGate = hash12(vec2(vFacade.y * 9.0, id.y));
    litChance *= mix(0.22, 1.0, smoothstep(0.12, 0.40, floorGate));
    litChance *= mix(1.0, 0.28, step(0.86, vFacade.y));
    float lit = step(1.0 - litChance, hash12(id + vFacade.y * 13.1));
    float cool = step(0.78, hash12(id + 4.2));
    vec3 bulb = mix(vec3(1.70, 0.78, 0.24), vec3(1.20, 1.08, 0.82), cool);
    float glowPane = winX * winY * belowTop * (1.0 - roof);
    color += bulb * lit * night * glowPane * mix(0.25, 1.0, crisp);
  }

  vec3 roofCol = min(color * vec3(1.18, 1.17, 1.14) + vec3(0.05), vec3(0.98));
  roofCol = mix(roofCol, vec3(dot(roofCol, vec3(0.333))), 0.15);
  color = mix(color, roofCol, roof);

  float crease = smoothstep(0.06, 0.4, length(fwidth(normalize(n))));
  color *= mix(1.0, 0.48, clamp(crease, 0.0, 1.0));
  float graze = smoothstep(0.16, 0.0, abs(n.z));
  color *= mix(1.0, 0.74, graze);
  gl_FragColor = vec4(max(color, vec3(0.0)), 1.0);
}
`,
  });
}
