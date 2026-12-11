import {
  AdditiveBlending,
  BackSide,
  Color,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
} from "three";
import { ICONS } from "../ui/icons";
import { SETTINGS_COPY } from "../ui/settingsCopy";
import { GLOBE_RADIUS, type MapOverlay } from "./types";

/**
 * A soft atmospheric halo around the globe — a back-side shell with a fresnel
 * rim that brightens toward the limb. Purely visual; additive over space.
 */
export class AtmosphereOverlay implements MapOverlay {
  readonly id = "atmosphere";
  readonly label = SETTINGS_COPY.sky.label;
  readonly detail = SETTINGS_COPY.sky.detail;
  readonly group = "settings" as const;
  readonly icon = ICONS.atmosphere;
  readonly object: Mesh;
  readonly defaultOn = true;

  constructor(radius = GLOBE_RADIUS * 1.012) {
    const material = new ShaderMaterial({
      transparent: true,
      side: BackSide,
      blending: AdditiveBlending,
      depthWrite: false,
      uniforms: { uColor: { value: new Color(0x4ea1ff) } },
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vView = mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vView;
        uniform vec3 uColor;
        void main() {
          vec3 viewDir = normalize(-vView);
          float rim = 1.0 - abs(dot(vNormal, viewDir));
          float intensity = pow(rim, 3.0);
          gl_FragColor = vec4(uColor, intensity);
        }
      `,
    });

    this.object = new Mesh(new SphereGeometry(radius, 64, 64), material);
    this.object.name = "atmosphere";
    this.object.visible = false;
  }
}
