import {
  Color,
  MeshBasicMaterial,
  SRGBColorSpace,
  type WebGLProgramParametersWithUniforms,
} from "three";
import {
  POLAR_FEATHER_DEG,
  POLAR_NIGHT,
  polarCutNorth,
  polarCutSouth,
} from "./polar";

/**
 * The daily photo stops on a tile edge, so the clouds just south of the
 * cap never see the hole. This dusk follows latitude, the same curve as
 * polarDuskWeight, on every tile that is already on screen.
 */

const feather = { value: POLAR_FEATHER_DEG };
const night = new Color().setRGB(
  POLAR_NIGHT.r / 255,
  POLAR_NIGHT.g / 255,
  POLAR_NIGHT.b / 255,
  SRGBColorSpace
);

const VERTEX = /* glsl */ `
vPolarLat = degrees(asin(clamp(normalize(position).y, -1.0, 1.0)));
`;

const FRAGMENT = /* glsl */ `
float gLat = radians(clamp(vPolarLat, -89.0, 89.0));
float geo = degrees(atan(tan(gLat) / 0.99330562));
float northT = uPolarCutN < 80.0
  ? clamp((geo - (uPolarCutN - uPolarFeather)) / uPolarFeather, 0.0, 1.0)
  : 0.0;
float southT = uPolarCutS > -80.0
  ? clamp((uPolarCutS + uPolarFeather - geo) / uPolarFeather, 0.0, 1.0)
  : 0.0;
float duskT = max(northT, southT);
float edge = duskT * duskT * (3.0 - 2.0 * duskT);
float pr = linToSrgb(diffuseColor.r) * 255.0;
float pg = linToSrgb(diffuseColor.g) * 255.0;
float pb = linToSrgb(diffuseColor.b) * 255.0;
float lum = dot(vec3(pr, pg, pb), vec3(0.2126, 0.7152, 0.0722));
float sat = max(pr, max(pg, pb)) - min(pr, min(pg, pb));
float dusk = edge;
if (pr > pb + 8.0 || (pg > pb + 10.0 && pg > pr + 4.0)) dusk = edge * 0.2;
else if (sat <= 14.0 && lum >= 48.0 && lum < 156.0) dusk = edge * 0.28;
diffuseColor.rgb = mix(diffuseColor.rgb, uPolarNight, dusk);
`;

export function applyPolarShade(material: MeshBasicMaterial): void {
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    shader.uniforms.uPolarCutN = polarCutNorth;
    shader.uniforms.uPolarCutS = polarCutSouth;
    shader.uniforms.uPolarFeather = feather;
    shader.uniforms.uPolarNight = { value: night };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying float vPolarLat;"
      )
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${VERTEX}`);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying float vPolarLat;
uniform float uPolarCutN;
uniform float uPolarCutS;
uniform float uPolarFeather;
uniform vec3 uPolarNight;
float linToSrgb(float c) {
  return c <= 0.0031308 ? c * 12.92 : 1.055 * pow(max(c, 0.0), 0.4166667) - 0.055;
}`
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>\n${FRAGMENT}`
      );
  };
  material.needsUpdate = true;
}
