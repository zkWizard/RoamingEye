/**
 * Glowing aurora ovals on the globe. A thin shell shades green and
 * violet around the magnetic poles, and the band follows tonight's
 * activity.
 */

import {
  AdditiveBlending,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type Scene,
} from "three";
import {
  latLonToUnit,
  NORTH_MAGNETIC_POLE,
  ovalBand,
  SOUTH_MAGNETIC_POLE,
} from "./oval";

const VERTEX = `
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = normalize(world.xyz);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const FRAGMENT = `
uniform vec3 uNorthPole;
uniform vec3 uSouthPole;
uniform float uPoleward;
uniform float uPeak;
uniform float uEquatorward;
uniform float uBrightness;
uniform float uTime;
varying vec3 vWorld;

float band(float magLat) {
  float halfWidth = max(0.5 * (uPoleward - uEquatorward), 0.8);
  float dist = abs(magLat - uPeak) / halfWidth;
  float core = smoothstep(1.05, 0.12, dist);
  float veil = smoothstep(1.45, 0.55, dist) * 0.45;
  return max(core, veil);
}

void main() {
  vec3 p = normalize(vWorld);
  float north = degrees(asin(clamp(dot(p, uNorthPole), -1.0, 1.0)));
  float south = degrees(asin(clamp(dot(p, uSouthPole), -1.0, 1.0)));
  float glow = max(band(north), band(south));
  if (glow <= 0.01) discard;
  float pulse = 0.88 + 0.12 * sin(uTime * 1.4 + p.x * 8.0 + p.z * 6.0);
  float edge = smoothstep(uEquatorward - 1.5, uPeak, max(north, south));
  vec3 green = vec3(0.25, 1.0, 0.48);
  vec3 violet = vec3(0.62, 0.38, 1.0);
  vec3 color = mix(violet, green, edge);
  float alpha = glow * uBrightness * pulse * 0.82;
  gl_FragColor = vec4(color * (0.75 + glow), alpha);
}
`;

export interface AuroraGlow {
  setActivity(kp: number): void;
  setVisible(on: boolean): void;
  tick(timeMs: number): void;
  dispose(): void;
}

function poleVector(lat: number, lon: number): Vector3 {
  const unit = latLonToUnit(lat, lon);
  return new Vector3(unit.x, unit.y, unit.z);
}

export function mountAuroraGlow(scene: Scene): AuroraGlow {
  const material = new ShaderMaterial({
    uniforms: {
      uNorthPole: {
        value: poleVector(NORTH_MAGNETIC_POLE.lat, NORTH_MAGNETIC_POLE.lon),
      },
      uSouthPole: {
        value: poleVector(SOUTH_MAGNETIC_POLE.lat, SOUTH_MAGNETIC_POLE.lon),
      },
      uPoleward: { value: 74 },
      uPeak: { value: 70 },
      uEquatorward: { value: 66 },
      uBrightness: { value: 0.5 },
      uTime: { value: 0 },
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
  });
  const mesh = new Mesh(new SphereGeometry(1.02, 96, 96), material);
  mesh.name = "aurora-glow";
  mesh.renderOrder = 3;
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);

  return {
    setActivity(kp: number) {
      const band = ovalBand(kp);
      material.uniforms.uPoleward.value = band.poleward;
      material.uniforms.uPeak.value = band.peak;
      material.uniforms.uEquatorward.value = band.equatorward;
      material.uniforms.uBrightness.value = band.brightness;
    },
    setVisible(on: boolean) {
      mesh.visible = on;
    },
    tick(timeMs: number) {
      material.uniforms.uTime.value = timeMs / 1000;
    },
    dispose() {
      scene.remove(mesh);
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
