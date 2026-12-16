import {
  DataTexture,
  FrontSide,
  LinearFilter,
  RGBAFormat,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
} from "three";
import { facadeGlslConstants } from "./buildingFacade";
import { cityLightGlsl } from "./buildingLight";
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
 * projected from the satellite picture, and night lights come from the
 * fragment shader, so a tile is still a single draw. The picture itself
 * is a texture the layer attaches once 3D is on.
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
 * `uRoofBox` is (min east, min north, span east, span north) in the
 * tile's metres. `uRoofMap` is the picture over that box. North is v = 1.
 */
let roofPlaceholder: DataTexture | null = null;

function roofPlaceholderTexture(): DataTexture {
  if (roofPlaceholder) return roofPlaceholder;
  const data = new Uint8Array([170, 166, 160, 255]);
  const texture = new DataTexture(data, 1, 1, RGBAFormat);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  roofPlaceholder = texture;
  return texture;
}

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
      uRoofMap: { value: roofPlaceholderTexture() },
      uHasRoofMap: { value: 0 },
      uRoofBox: { value: new Vector4(-500, -500, 1000, 1000) },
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
uniform sampler2D uRoofMap;
uniform float uHasRoofMap;
uniform vec4 uRoofBox;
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
${cityLightGlsl()}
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
  // A water picture is not a building. The marker is darker than a river.
  if (vRoof.r < 0.012 && vRoof.g < 0.012 && vRoof.b > 0.018 && vRoof.b < 0.055) discard;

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
  float day = clamp(ndl * SUN_WRAP + SUN_BIAS, 0.0, 1.0);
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
  // Hip slopes count as roofs up close. From the city frame the normal
  // flickers, so the cap is the top of the wall instead.
  float roofFace = smoothstep(0.45, 0.82, nrm.z);
  float roofGeom = smoothstep(0.62, 0.90, vExtrude / max(vFacade.x, 1.0));
  float roof = mix(roofFace, roofGeom, overview);
  // Base shadow is applied after the photo mix, or the picture washes it out
  // and the block looks like it is floating on the street.
  vec3 color = vColor * shade;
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
  // Glass keeps its own colour. Brick and concrete take a little of the
  // picture so a row sits in the block, without becoming the roof.
  float photoTake = PHOTO_TAKE * mix(1.0, 0.50, step(1.5, vFacade.z));
  float take = hasSample;
  color = mix(color, photo * sunLit, photoTake * take);
  float nightOnly = night * (1.0 - take);
  color *= mix(1.0, ${NIGHT_UNSAMPLED.toFixed(2)}, nightOnly);
  color *= mix(vec3(1.0), vec3(0.80, 0.86, 0.98), nightOnly);
  // A little sky fill on the shaded wall, so the dark face is open air
  // rather than a flat grey side of a box.
  color += vec3(0.035, 0.05, 0.075) * clamp(1.0 - day, 0.0, 1.0) * (1.0 - roof) * (1.0 - overview);

  float kind = clamp(vFacade.z, 0.0, 2.0);
  float bay = mix(BAY_BRICK, BAY_CONCRETE, step(0.5, kind));
  bay = mix(bay, BAY_GLASS, step(1.5, kind));
  float insetX = mix(INSET_X0, INSET_X1, step(0.5, kind));
  insetX = mix(insetX, INSET_X2, step(1.5, kind));
  float insetLo = mix(INSET_LO0, INSET_LO1, step(0.5, kind));
  insetLo = mix(insetLo, INSET_LO2, step(1.5, kind));
  float insetHi = mix(INSET_HI0, INSET_HI1, step(0.5, kind));
  insetHi = mix(insetHi, INSET_HI2, step(1.5, kind));

  // Neighbours keep different stone after the photo mix, or a block is one grey.
  float toneLuma = mix(TONE_LO, TONE_HI, clamp(vFacade.y, 0.0, 1.0));
  float warm = (hash12(vec2(vFacade.y * 19.7, 3.1)) - 0.5) * TONE_WARM;
  color *= vec3(
    toneLuma * (1.0 + warm),
    toneLuma * (1.0 + warm * 0.20),
    toneLuma * (1.0 - warm * 0.85)
  );
  // Warm sun and cool shade after the photo, so the mix does not wash them out.
  vec3 grade = mix(SHADE_GRADE, SUN_GRADE, day);
  grade = mix(grade, vec3(1.0), overview);
  color *= grade;
  // A glass shaft picks up a little sky toward the top. The foot stays
  // in the contact shadow below, so the tower is not one blue slab.
  float glassAmt = smoothstep(1.45, 1.85, vFacade.z);
  float rise = clamp(vExtrude / max(vFacade.x, 6.0), 0.0, 1.0);
  color += vec3(0.025, 0.055, 0.09) * glassAmt * rise * (1.0 - roof) * (0.4 + 0.6 * day);

  float wallPx = max(fwidth(vExtrude), 1e-3);
  float floorPx = FLOOR_H / wallPx;
  // Position derivatives, taken once. The face normal is already a derivative,
  // so fwidth of a window uv built from that normal is undefined. On this
  // driver it came back wide enough that every pane faded out, and the wall
  // stayed a flat slab even when a storey was already several pixels tall.
  vec2 dPx = dFdx(vLocal.xy);
  vec2 dPy = dFdy(vLocal.xy);
  vec2 alongDir = normalize(vec2(-nrm.y, nrm.x) + vec2(1e-4, 0.0));
  float bayMpp = length(vec2(dot(dPx, alongDir), dot(dPy, alongDir)));
  float axisMpp = length(vec2(dot(dPx, axis), dot(dPy, axis)));
  vec2 perp = vec2(-axis.y, axis.x);
  float perpMpp = length(vec2(dot(dPx, perp), dot(dPy, perp)));
  // A quad that barely moves along the normal's tangent uses the footprint
  // direction that actually crosses the screen. Ignore a zero step: that is
  // the axis the quad did not travel, not a high-resolution face.
  float axisStep = axisMpp > 1e-3 ? axisMpp : 1000.0;
  float perpStep = perpMpp > 1e-3 ? perpMpp : 1000.0;
  float faceMpp = bayMpp > 1e-3 ? bayMpp : min(axisStep, perpStep);
  // A tilted street makes one screen step cover many ground metres. That
  // is not a window column. When it is much coarser than the storey, size
  // the bays from the storey so a close wall still gets a grid.
  faceMpp = mix(faceMpp, wallPx, step(wallPx * 3.0, faceMpp));
  float bayPx = bay / max(faceMpp, 1e-3);
  float along = dot(vLocal.xy, alongDir) + vFacade.y * bay;
  // Storey size, not the ground step. On a tilted street the ground
  // covers many metres per pixel while a wall is still several pixels
  // tall, and that test was hiding the windows.
  float detail = smoothstep(BAY_FADE_PX, BAY_FULL_PX, floorPx);
  detail *= smoothstep(BAY_COL_FADE_PX, BAY_COL_FULL_PX, bayPx);

  // Contact shadow on the wall only. A roof stays the cap, not a dark slab.
  float foot = smoothstep(0.0, AO_H, vExtrude);
  float baseAo = mix(AO_GROUND, 1.0, foot);
  baseAo *= mix(AO_CONTACT, 1.0, smoothstep(0.0, CONTACT_H, vExtrude));
  color *= mix(baseAo, 1.0, roof);
  float canyon = mix(CANYON_GROUND, 1.0, smoothstep(0.0, CANYON_H, vExtrude));
  color *= mix(canyon, 1.0, roof);

  float plinth = 1.0 - smoothstep(PLINTH_M - 0.35, PLINTH_M + 0.25, vExtrude);
  float plinthOn = smoothstep(PLINTH_FADE_PX, PLINTH_FULL_PX, floorPx) * (1.0 - roof);
  color *= mix(1.0, PLINTH_SHADE, plinth * plinthOn);
  float plinthJoint = 1.0 - smoothstep(0.08, 0.42, abs(vExtrude - PLINTH_M));
  color += vec3(0.05, 0.045, 0.035) * plinthJoint * plinthOn;

  // Cell size in uv, from the same position derivatives. Not fwidth(uv):
  // that would differentiate the normal a second time.
  vec2 uv = vec2(along / bay, vExtrude / FLOOR_H);
  vec2 fwReal = max(vec2(faceMpp / bay, wallPx / FLOOR_H), vec2(0.0015));
  float alias = 1.0 - smoothstep(ALIAS_LO, ALIAS_HI, max(fwReal.x, fwReal.y));
  float panes = detail * alias * (1.0 - roof);
  if (panes > 0.02) {
    vec2 fw = fwReal;
    vec2 f = fract(uv);
    vec2 id = floor(uv);
    float winX = smoothstep(insetX - fw.x, insetX + fw.x, f.x);
    winX *= smoothstep(1.0 - insetX + fw.x, 1.0 - insetX - fw.x, f.x);
    float winY = smoothstep(insetLo - fw.y, insetLo + fw.y, f.y);
    winY *= smoothstep(1.0 - insetHi + fw.y, 1.0 - insetHi - fw.y, f.y);
    float aboveBase = smoothstep(PLINTH_M - 0.15, PLINTH_M + 0.55, vExtrude);
    float belowTop = smoothstep(0.7, 1.45, vFacade.x - vExtrude);
    float opening = winX * winY * aboveBase * belowTop * panes;

    float revealX = smoothstep(insetX - 0.07 - fw.x, insetX - fw.x, f.x);
    revealX *= smoothstep(1.0 - insetX + 0.07 + fw.x, 1.0 - insetX + fw.x, f.x);
    float revealY = smoothstep(insetLo - 0.06 - fw.y, insetLo - fw.y, f.y);
    revealY *= smoothstep(1.0 - insetHi + 0.06 + fw.y, 1.0 - insetHi - fw.y, f.y);
    float reveal = revealX * revealY * aboveBase * belowTop * panes * (1.0 - opening);
    color *= mix(1.0, 0.78, reveal);

    float vary = hash12(id + vec2(vFacade.y * 17.3, 2.2));
    vec3 pane = vec3(GLASS_R0, GLASS_G0, GLASS_B0);
    pane = mix(pane, vec3(GLASS_R1, GLASS_G1, GLASS_B1), step(0.5, kind));
    pane = mix(pane, vec3(GLASS_R2, GLASS_G2, GLASS_B2), step(1.5, kind));
    float vMul = GLASS_VARY_LO + vary * GLASS_VARY_SPAN;
    float dMul = GLASS_DAY_LO + day * GLASS_DAY_SPAN;
    pane *= vMul * dMul * mix(1.0, 0.42, nightOnly);
    float sheen = smoothstep(0.46, 0.94, f.y) * mix(0.35, 1.0, day) * (1.0 - nightOnly);
    pane += vec3(0.05, 0.08, 0.13) * sheen;
    color = mix(color, pane, opening);

    // Daytime fragments skip the light hash. The branch is the same across a tile.
    if (night > 0.001) {
      float litChance = mix(LIT_BRICK, LIT_CONCRETE, step(0.5, kind));
      litChance = mix(litChance, LIT_GLASS, step(1.5, kind));
      float floorGate = hash12(vec2(vFacade.y * 9.0, id.y));
      litChance *= mix(0.22, 1.0, smoothstep(0.12, 0.40, floorGate));
      litChance *= mix(1.0, 0.28, step(0.86, vFacade.y));
      float lit = step(1.0 - litChance, hash12(id + vFacade.y * 13.1));
      float cool = step(0.78, hash12(id + 4.2));
      vec3 bulb = mix(vec3(1.70, 0.78, 0.24), vec3(1.20, 1.08, 0.82), cool);
      float glowPane = winX * winY * aboveBase * belowTop * (1.0 - roof);
      color += bulb * lit * nightOnly * glowPane * panes;
    }
  }

  // The cap. The satellite picture is projected onto the roof in this
  // tile's east-north frame, so the roof matches the ground under it.
  // A flat roof keeps that picture. A slope still takes the sun. With
  // no picture yet, the centroid sample stands in, then a terrace tint.
  float slope = 1.0 - smoothstep(0.68, 0.94, nrm.z);
  float facing = clamp((ndl - 0.2) * 1.8, 0.0, 1.0);
  float roofSpan = mix(0.58, 1.42, facing);
  float roofSun = mix(0.94, roofSpan, slope * (1.0 - overview));
  float roofCell = hash12(floor(vLocal.xy * 0.05) + vec2(vFacade.y * 9.2, 1.7));
  float grain = (roofCell - 0.5) * ROOF_GRAIN;
  float sweep = sin(dot(vLocal.xy, sunH) * 0.065 + vFacade.y * 6.283185) * ROOF_SWEEP;
  float roofDetail = smoothstep(BAY_FADE_PX, BAY_FULL_PX, floorPx);
  float flatCap = smoothstep(0.72, 0.96, nrm.z);
  float towerAmt = smoothstep(TOWER_LO, TOWER_HI, vFacade.x);
  vec3 terrace = ROOF_GRAVEL;
  if (towerAmt > 0.65) terrace = ROOF_MECHANICAL;
  else if (flatCap < 0.45 && vFacade.x < 28.0) terrace = vFacade.y < 0.46 ? ROOF_SLATE : ROOF_CLAY;
  else if (vFacade.y > 0.84 && vFacade.x < 55.0) terrace = ROOF_PLANTED;
  else if (vFacade.y > 0.48) terrace = ROOF_MEMBRANE;
  vec2 roofUv = (vLocal.xy - uRoofBox.xy) / max(uRoofBox.zw, vec2(1.0));
  vec3 mapped = color;
  float useMap = uHasRoofMap;
  // The sample is uniform, so a tile with no picture skips it. Sampling
  // every block is what stalled the city before the far tiles were built.
  // From the city frame a copied photo is the ground, so the block vanishes.
  // Keep most of the wall tone there. Up close the roof is the picture.
  if (useMap > 0.5) {
    mapped = texture2D(uRoofMap, clamp(roofUv, 0.0, 1.0)).rgb;
    float mapTake = mix(0.42, 1.0, 1.0 - overview);
    mapped = mix(color, mapped, mapTake);
  }
  vec3 pictured = mix(photo, mapped, useMap);
  float hasPic = max(hasSample, useMap);
  vec3 roofCol = mix(color * terrace, pictured, hasPic);
  roofCol *= mix(vec3(${roofLiftGlsl()}), vec3(1.0), useMap);
  roofCol *= roofSun;
  float grit = grain * roofDetail * (1.0 - useMap) + sweep * mix(1.0, 0.22, useMap);
  roofCol *= max(0.72, 1.0 + grit);
  color = mix(color, roofCol, roof);
  vec3 shaft = mix(vec3(1.0), SHAFT_COOL, towerAmt);
  color *= mix(shaft, vec3(1.0), roof);
  float fromTop = 1.0 - clamp(vExtrude / max(vFacade.x, 1.0), 0.0, 1.0);
  float inCrown = 1.0 - smoothstep(CROWN_BAND * 0.40, CROWN_BAND, fromTop);
  float crown = 1.0 - (1.0 - CROWN_SHADE) * inCrown * towerAmt;
  color *= mix(crown, 1.0, roof);
  // Parapet: a shadow under the coping, then a light stone lip. A short
  // building that is only a few pixels tall skips it, so the wide view
  // does not grow a bright speck on every roof.
  float buildingPx = vFacade.x / wallPx;
  float edgeOn = smoothstep(8.0, 14.0, buildingPx) * (1.0 - smoothstep(0.25, 0.9, overview));
  float topPx = (vFacade.x - vExtrude) / wallPx;
  float lip = (1.0 - smoothstep(0.2, 1.8, topPx)) * (1.0 - roof) * edgeOn;
  float capShadow = smoothstep(1.2, 2.3, topPx) * (1.0 - smoothstep(2.7, 4.6, topPx));
  capShadow *= (1.0 - roof) * edgeOn;
  color *= mix(1.0, 0.55, capShadow);
  color += color * 0.24 * lip;

  float crease = smoothstep(0.06, 0.4, length(fwidth(normalize(n))));
  color *= mix(1.0, mix(0.78, 1.0, overview), clamp(crease, 0.0, 1.0));
  float graze = smoothstep(0.16, 0.0, abs(n.z));
  color *= mix(1.0, mix(0.82, 1.0, overview), graze);
  // Up close, a short row still shares one extra sun so neighbours separate.
  // The city frame already has a face shade, so the extra sun stays off there.
  // The cap of a low block is a little warmer, stone in the picture rather than a cool sheet.
  float low = 1.0 - smoothstep(26.0, 48.0, vFacade.x);
  float close = smoothstep(BAY_FADE_PX, BAY_FULL_PX, floorPx);
  color *= mix(1.0, factor, low * close);
  float cap = smoothstep(0.72, 0.96, vExtrude / max(vFacade.x, 0.5));
  color *= mix(vec3(1.0), vec3(${lowCapGlsl()}), cap * low);
  float haze = smoothstep(
    uEdge0 * HAZE_EDGE0,
    max(uEdge1 * HAZE_EDGE1, uEdge0 * HAZE_EDGE0 + 1.0),
    dist
  );
  float luma = dot(color, vec3(0.30, 0.50, 0.20));
  vec3 fog = vec3(luma * 0.90 + 0.07, luma * 0.93 + 0.08, luma * 0.86 + 0.13);
  color = mix(color, fog, haze * HAZE_TAKE);
  gl_FragColor = vec4(max(color, vec3(0.0)), 1.0);
}
`,
  });
}
