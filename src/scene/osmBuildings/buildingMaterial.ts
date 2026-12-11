import { FrontSide, ShaderMaterial, Vector2, Vector3 } from "three";
import { facadeGlslConstants } from "./buildingFacade";
import { buildingSunDirection } from "./buildingSun";
import {
  BLOCK_SUN_HI,
  BLOCK_SUN_LO,
  NIGHT_UNSAMPLED,
  lowCapGlsl,
  roofLiftGlsl,
  wallShadeGlsl,
} from "./buildingTone";

/**
 * One material for every footprint. Face shading, window grids, a roof
 * taken from the satellite picture, and night lights come from the
 * fragment shader, so a tile is still a single draw and nothing is
 * downloaded.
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
      // 1 until a tile clones the material and fades its own copy in.
      uFade: { value: 1 },
      // View aim in this tile's east/north metres. A large edge keeps the
      // first frame solid until the layer sets the real fade.
      uAim: { value: new Vector2() },
      uEdge0: { value: 1e6 },
      uEdge1: { value: 1e6 },
    },
    side: FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    vertexShader: /* glsl */ `
attribute float aBase;
attribute vec3 aColor;
attribute vec3 aRoof;
attribute vec3 aFacade;
attribute vec2 aAxis;
varying vec3 vColor;
varying vec3 vRoof;
varying vec3 vLocal;
varying vec3 vFacade;
varying vec2 vAxis;
varying vec3 vSunLocal;
varying float vExtrude;
uniform float uHeightScale;
uniform vec3 uSunDir;
uniform float uFade;
uniform vec2 uAim;
uniform float uEdge0;
uniform float uEdge1;
void main() {
  // Outer rows settle a little. A full tower on the rim reads as a wall.
  float dist = distance(position.xy, uAim);
  float edge = 1.0 - smoothstep(uEdge0, uEdge1, dist);
  float alpha = clamp(uFade * edge, 0.0, 1.0);
  float settle = mix(0.82, 1.0, alpha);
  // 0.4 m keeps the base off the terrain without a tilt parallax you can see.
  vec3 lifted = vec3(position.x, position.y, position.z * settle + aBase * uHeightScale + 0.4);
  vLocal = lifted;
  vExtrude = position.z;
  vColor = aColor;
  vRoof = aRoof;
  vFacade = aFacade;
  vAxis = aAxis;
  // Sun in the tile's east-north-up frame. A pure rotation, so the
  // transpose is the inverse. Face derivatives fall apart when a block
  // is only a pixel or two, and this direction does not.
  vSunLocal = normalize(transpose(mat3(modelMatrix)) * uSunDir);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(lifted, 1.0);
}
`,
    fragmentShader: /* glsl */ `
precision highp float;
uniform vec3 uSunDir;
uniform float uFade;
uniform vec2 uAim;
uniform float uEdge0;
uniform float uEdge1;
uniform mat4 modelViewMatrix;
varying vec3 vColor;
varying vec3 vRoof;
varying vec3 vLocal;
varying vec3 vFacade;
varying vec2 vAxis;
varying vec3 vSunLocal;
varying float vExtrude;
${facadeGlslConstants()}
${wallShadeGlsl()}
float hash12(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
void main() {
  float dist = distance(vLocal.xy, uAim);
  float edge = 1.0 - smoothstep(uEdge0, uEdge1, dist);
  float alpha = uFade * edge;
  // One decision for the whole footprint. A screen-pixel hatch drew a
  // hard circle and left pale scraps where a tower used to be.
  if (alpha < 0.995 && (alpha <= 0.02 || vFacade.y > alpha)) discard;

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
  // Soft wrap. A wall facing away from the sun still has a tone, and the
  // lit face stays a little lighter, without a hard two-tone slab.
  float day = clamp(ndl * 0.62 + 0.34, 0.0, 1.0);
  // Far from the city a face is a pixel or two, so the normal is noise.
  // The block then takes one sun from its long wall.
  float metresPerPx = length(fwidth(vLocal.xy));
  float overview = smoothstep(OVERVIEW_LO, OVERVIEW_HI, metresPerPx);
  vec2 axis = vAxis;
  float axisLen = length(axis);
  axis = axisLen > 0.2 ? axis / axisLen : vec2(1.0, 0.0);
  vec2 sunH = vSunLocal.xy;
  float sunLen = length(sunH);
  sunH = sunLen > 0.05 ? sunH / sunLen : vec2(0.0, 1.0);
  float streetAlong = abs(dot(axis, sunH));
  float blockSun = mix(${BLOCK_SUN_LO.toFixed(2)}, ${BLOCK_SUN_HI.toFixed(2)}, streetAlong);
  float wobble = (vFacade.y - 0.5) * BLOCK_WOBBLE;
  float factor = clamp(blockSun + wobble, BLOCK_MIN, BLOCK_MAX);
  float faceShade = mix(FACE_LO, FACE_HI, day);
  float shade = mix(faceShade, factor, overview);
  // Cool sky on the shade side, warm sun on the lit side.
  vec3 grade = mix(vec3(0.84, 0.91, 1.07), vec3(1.08, 1.02, 0.90), day);
  grade = mix(grade, vec3(1.0), overview);
  // Hip slopes count as roofs up close. From the city frame the normal
  // flickers, so the cap is the top of the wall instead.
  float roofFace = smoothstep(0.45, 0.82, nrm.z);
  float roofGeom = smoothstep(0.62, 0.90, vExtrude / max(vFacade.x, 1.0));
  float roof = mix(roofFace, roofGeom, overview);
  // Gentle darkening at the foot, so the wall meets the street.
  float ao = mix(0.70, 1.0, smoothstep(0.0, 22.0, vExtrude));
  ao *= mix(0.86, 1.0, smoothstep(0.0, 2.4, vExtrude));
  vec3 color = vColor * shade * grade * ao;
  // Sky light on the walls, plus a little side-to-side difference so two
  // faces of the same block are not the same tone.
  float sky = clamp(nrm.z * 0.5 + 0.5, 0.0, 1.0);
  float hemi = mix(0.84, 1.0, sky);
  float sideLen = max(length(nrm.xy), 1e-4);
  float face = dot(nrm.xy / sideLen, vec2(0.42, 0.91)) * 0.5 + 0.5;
  float ambient = mix(0.90, 1.05, clamp(face, 0.0, 1.0));
  color *= mix(hemi * ambient, 1.0, max(roof * 0.65, overview));
  // The picture under the footprint is a byte colour, darker than the
  // wall paint. Lift it, then keep the sun: a shaded face stays shaded.
  // The ground photo stays daytime, so the sample stays on after dark.
  // Crushing it is what painted Paris as a near-black carpet at night.
  float hasSample = step(0.04, dot(vRoof, vec3(1.0)));
  vec3 photo = clamp(vRoof * PHOTO_LIFT + vec3(PHOTO_ADD), 0.0, 1.0);
  float srcLuma = max(dot(vColor, SHADE_LUMA), 0.2);
  float sunLit = clamp(dot(color, SHADE_LUMA) / srcLuma, SUN_KEEP_LO, SUN_KEEP_HI);
  float take = hasSample;
  color = mix(color, photo * sunLit, PHOTO_TAKE * take);
  float nightOnly = night * (1.0 - take);
  color *= mix(1.0, ${NIGHT_UNSAMPLED.toFixed(2)}, nightOnly);
  color *= mix(vec3(1.0), vec3(0.80, 0.86, 0.98), nightOnly);
  // A little sky fill on the shaded wall, so the dark face is open air
  // rather than a flat grey side of a box.
  color += vec3(0.035, 0.05, 0.075) * clamp(1.0 - day, 0.0, 1.0) * (1.0 - roof) * (1.0 - overview);

  float kind = clamp(vFacade.z, 0.0, 2.0);
  float bay = mix(BAY_BRICK, BAY_CONCRETE, step(0.5, kind));
  bay = mix(bay, BAY_GLASS, step(1.5, kind));
  float kindT = kind * 0.5;
  float insetX = mix(0.30, 0.07, kindT);
  float insetLo = mix(0.24, 0.10, kindT);
  float insetHi = mix(0.22, 0.08, kindT);

  // Storey lines. A floor that is only a pixel or two stays a plain wall,
  // because a half-drawn grid is the speckle.
  float wallPx = max(fwidth(vExtrude), 1e-3);
  float floorPx = FLOOR_H / wallPx;
  float story = vExtrude / FLOOR_H;
  float sfw = max(fwidth(story), 1e-4);
  float sf = fract(story);
  float wallFace = (1.0 - roof) * (1.0 - smoothstep(0.2, 0.85, overview));
  float corniceW = clamp(1.45 / max(floorPx, 1.0), 0.035, 0.18);
  float cornice = 1.0 - smoothstep(corniceW, corniceW + sfw, min(sf, 1.0 - sf));
  cornice *= smoothstep(CORNICE_PX, CORNICE_PX + 1.2, floorPx) * wallFace;
  color *= mix(1.0, 0.74, cornice);
  float rowIn = smoothstep(0.32, 0.42, sf) * (1.0 - smoothstep(0.56, 0.68, sf));
  float rowAmt = smoothstep(ROW_PX, ROW_PX + 1.6, floorPx);
  rowAmt *= 1.0 - smoothstep(PANE_PX, PANE_PX + 2.0, floorPx);
  rowAmt *= wallFace;
  color = mix(color, color * vec3(0.64, 0.72, 0.82), rowIn * rowAmt);

  // Along-wall metres. The tangent is horizontal, so a roof (normal up) drops out.
  vec3 tangent = cross(vec3(0.0, 0.0, 1.0), nrm);
  float tLen = max(length(tangent), 1e-4);
  float along = dot(vLocal.xy, tangent.xy) / tLen + vFacade.y * bay;
  vec2 uv = vec2(along / bay, vExtrude / FLOOR_H);
  vec2 fwReal = fwidth(uv);
  float bayPx = bay / max(metresPerPx, 1e-3);
  // Individual panes only once a floor and a bay are both several pixels.
  float crisp = smoothstep(PANE_PX, PANE_PX + 2.0, floorPx);
  crisp *= smoothstep(4.5, 7.0, bayPx);
  crisp *= 1.0 - overview;
  if (crisp > 0.02) {
    vec2 fw = max(min(fwReal, vec2(0.12)), vec2(0.001));
    vec2 f = fract(uv);
    vec2 id = floor(uv);
    float winX = smoothstep(insetX - fw.x, insetX + fw.x, f.x);
    winX *= smoothstep(1.0 - insetX + fw.x, 1.0 - insetX - fw.x, f.x);
    float winY = smoothstep(insetLo - fw.y, insetLo + fw.y, f.y);
    winY *= smoothstep(1.0 - insetHi + fw.y, 1.0 - insetHi - fw.y, f.y);
    float belowTop = smoothstep(0.35, 1.15, vFacade.x - vExtrude);
    float opening = winX * winY * belowTop * (1.0 - roof) * crisp;

    vec3 pane = mix(vec3(0.14, 0.15, 0.16), vec3(0.11, 0.17, 0.26), kindT);
    float refl = smoothstep(0.40, 0.92, f.y);
    pane += vec3(0.08, 0.11, 0.14) * refl * (1.0 - nightOnly);
    pane *= mix(0.50, 1.12, day);
    pane *= mix(1.0, 0.45, nightOnly);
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
      color += bulb * lit * nightOnly * glowPane * mix(0.25, 1.0, crisp);
    }
  }

  // The cap is the wall colour, a touch lighter and warmer. A flat roof
  // keeps one sun (Tokyo's towers). A hip varies by which way it faces,
  // so neighbouring blocks do not merge into one carpet. The midpoint
  // stays near the picture; only the spread changes.
  float slope = 1.0 - smoothstep(0.68, 0.94, nrm.z);
  float facing = clamp((ndl - 0.2) * 1.8, 0.0, 1.0);
  float roofSpan = mix(0.58, 1.42, facing);
  float roofSun = mix(1.0, roofSpan, slope * (1.0 - overview));
  vec3 roofCol = color * vec3(${roofLiftGlsl()}) * roofSun;
  color = mix(color, roofCol, roof);
  // Parapet: a shadow under the coping, then a light stone lip. Measured
  // in pixels so a short block still has a crisp roof edge.
  float topPx = (vFacade.x - vExtrude) / wallPx;
  float lip = (1.0 - smoothstep(0.15, 1.4, topPx)) * (1.0 - roof);
  float capShadow =
    smoothstep(0.9, 1.6, topPx) * (1.0 - smoothstep(2.0, 3.0, topPx));
  capShadow *= (1.0 - roof);
  color *= mix(1.0, 0.68, capShadow);
  color += vec3(0.05, 0.055, 0.075) * lip;

  float crease = smoothstep(0.06, 0.4, length(fwidth(normalize(n))));
  color *= mix(1.0, mix(0.78, 1.0, overview), clamp(crease, 0.0, 1.0));
  float graze = smoothstep(0.16, 0.0, abs(n.z));
  color *= mix(1.0, mix(0.82, 1.0, overview), graze);
  // Up close, a short row still shares one extra sun so neighbours separate.
  // The city frame already has a face shade, so the extra sun stays off there.
  // The cap of a low block is a little warmer, stone in the picture rather than a cool sheet.
  float low = 1.0 - smoothstep(26.0, 48.0, vFacade.x);
  float close = smoothstep(ROW_PX, ROW_PX + 2.0, floorPx);
  color *= mix(1.0, factor, low * close);
  float cap = smoothstep(0.72, 0.96, vExtrude / max(vFacade.x, 0.5));
  color *= mix(vec3(1.0), vec3(${lowCapGlsl()}), cap * low);
  gl_FragColor = vec4(max(color, vec3(0.0)), 1.0);
}
`,
  });
}
