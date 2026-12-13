import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  FrontSide,
  Points,
  ShaderMaterial,
  Vector3,
  type Mesh,
} from "three";
import {
  atmosphereFragmentShader,
  atmosphereLook,
  type AtmosphereLook,
} from "../lib/scatter";
import { starField } from "../lib/stars";

const STAR_VERTEX = /* glsl */ `
  attribute float aBright;
  varying float vBright;
  void main() {
    vBright = aBright;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aBright * 70.0 / -mv.z, 0.35, 1.7);
    gl_Position = projectionMatrix * mv;
  }
`;

const STAR_FRAGMENT = /* glsl */ `
  varying float vBright;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float disk = dot(p, p);
    if (disk > 1.0) discard;
    float glow = exp(-disk * 5.0) * vBright;
    gl_FragColor = vec4(0.93, 0.95, 1.0, glow);
  }
`;

/** About six thousand stars. Hidden in light mode by the caller. */
export function createStarfield(): Points {
  const field = starField();
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(field.positions, 3));
  geometry.setAttribute("aBright", new BufferAttribute(field.brightness, 1));
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    vertexShader: STAR_VERTEX,
    fragmentShader: STAR_FRAGMENT,
  });
  const points = new Points(geometry, material);
  points.name = "starfield";
  points.frustumCulled = false;
  return points;
}

const ATMOSPHERE_VERTEX = /* glsl */ `
  varying float vRim;
  varying float vSun;
  uniform vec3 uSun;
  void main() {
    vec3 n = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vRim = 1.0 - abs(dot(n, normalize(-mv.xyz)));
    vSun = dot(normalize(position), normalize(uSun));
    gl_Position = projectionMatrix * mv;
  }
`;

export interface AtmosphereLight {
  setSun(x: number, y: number, z: number): void;
  /** Limb width, brightness, and shell size for the page theme. */
  setLook(look: AtmosphereLook): void;
}

/**
 * Replace the flat fresnel shell with the single-scattering limb.
 * The mesh stays the toolbar's atmosphere object.
 */
export function mountScattering(mesh: Mesh): AtmosphereLight {
  const sun = new Vector3(1, 0.15, 0.35);
  const look = atmosphereLook("dark");
  const material = new ShaderMaterial({
    transparent: true,
    side: FrontSide,
    blending: AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    uniforms: {
      uSun: { value: sun },
      uGain: { value: look.gain },
      uRimPower: { value: look.rimPower },
      uAirWeight: { value: look.airWeight },
    },
    vertexShader: ATMOSPHERE_VERTEX,
    fragmentShader: atmosphereFragmentShader(),
  });
  const previous = mesh.material;
  mesh.material = material;
  const old = Array.isArray(previous) ? previous : [previous];
  for (const entry of old) entry.dispose();
  return {
    setSun(x: number, y: number, z: number) {
      sun.set(x, y, z);
    },
    setLook(next: AtmosphereLook) {
      material.uniforms.uGain.value = next.gain;
      material.uniforms.uRimPower.value = next.rimPower;
      material.uniforms.uAirWeight.value = next.airWeight;
      mesh.scale.setScalar(next.shellScale);
    },
  };
}
