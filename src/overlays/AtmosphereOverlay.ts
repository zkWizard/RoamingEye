import { Mesh, MeshBasicMaterial, SphereGeometry } from "three";
import { ICONS } from "../ui/icons";
import { SETTINGS_COPY } from "../ui/settingsCopy";
import { GLOBE_RADIUS, type MapOverlay } from "./types";

/**
 * The atmosphere toggle and its shell. The shell is invisible until the sky
 * chunk replaces this material with the limb glow, so the entry chunk does
 * not carry a shader.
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
    const material = new MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.object = new Mesh(new SphereGeometry(radius, 64, 64), material);
    this.object.name = "atmosphere";
    this.object.visible = false;
  }
}
