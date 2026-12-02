import { FrontSide, ShaderMaterial, Vector3 } from "three";
import { buildingSunDirection } from "./buildingSun";

/**
 * One material for every footprint. Face shading, a darker base, and a crease
 * along each edge come from the fragment shader, so a tile is a single draw.
 *
 * `uHeightScale` matches the terrain displacement. Ground height is stored
 * unscaled on the vertex (`aBase`) and applied here, so a zoom that changes
 * the exaggeration does not leave the blocks floating.
 *
 * The sun is the real one. After it has set, the same azimuth is lifted just
 * above the horizon so the faces still separate at night.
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
varying vec3 vColor;
varying vec3 vLocal;
varying float vExtrude;
uniform float uHeightScale;
void main() {
  // 0.4 m keeps the base off the terrain without a tilt parallax you can see.
  vec3 lifted = vec3(position.x, position.y, position.z + aBase * uHeightScale + 0.4);
  vLocal = lifted;
  vExtrude = position.z;
  vColor = aColor;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(lifted, 1.0);
}
`,
    fragmentShader: /* glsl */ `
precision highp float;
uniform vec3 uSunDir;
uniform mat4 modelViewMatrix;
varying vec3 vColor;
varying vec3 vLocal;
varying float vExtrude;
void main() {
  // Face normal in metres, then into view space. Derivatives of a world
  // position flicker: the globe matrix leaves too little precision.
  vec3 nLocal = cross(dFdx(vLocal), dFdy(vLocal));
  vec3 n = normalize(mat3(modelViewMatrix) * nLocal);
  vec3 up = normalize(mat3(modelViewMatrix) * vec3(0.0, 0.0, 1.0));
  vec3 sun = normalize(mat3(viewMatrix) * uSunDir);
  float elev = dot(sun, up);
  if (elev < 0.12) {
    sun = normalize(sun - up * elev + up * 0.34);
  }
  float ndl = dot(n, sun);
  // Wrap so a wall facing away from the sun still has a tone, and the lit face
  // stays clearly lighter. That is what makes a block read as solid.
  float day = clamp(ndl * 0.75 + 0.22, 0.0, 1.0);
  float shade = mix(0.32, 1.16, day);
  vec3 grade = mix(vec3(0.90, 0.94, 1.04), vec3(1.08, 1.02, 0.92), day);
  float roof = smoothstep(0.55, 0.92, normalize(nLocal).z);
  // Darken the foot of the wall, then a little more in the last couple of metres.
  float ao = mix(0.46, 1.0, smoothstep(0.0, 28.0, vExtrude));
  ao *= mix(0.72, 1.0, smoothstep(0.0, 3.0, vExtrude));
  vec3 color = vColor * shade * grade * ao;
  color = mix(color, min(color * 1.1, vec3(0.94)), roof * 0.85);
  float crease = smoothstep(0.06, 0.4, length(fwidth(normalize(n))));
  color *= mix(1.0, 0.48, clamp(crease, 0.0, 1.0));
  float graze = smoothstep(0.16, 0.0, abs(n.z));
  color *= mix(1.0, 0.74, graze);
  gl_FragColor = vec4(max(color, vec3(0.0)), 1.0);
}
`,
  });
}
