import type { Object3D, PerspectiveCamera } from "three";
import {
  BORDER_DESKTOP_WIDTH,
  COUNTY_ARM_DISTANCE,
  countyLineOpacity,
} from "../lib/atlasBorders";
import { parseBorderLines } from "../lib/borderLines";
import {
  BORDER_CORE,
  BORDER_HALO,
  COUNTY_BORDER_CASING,
  COUNTY_BORDER_WIDTH_PX,
} from "../lib/borderStyle";
import { vector3ToGeodeticLatLng } from "../lib/geo";
import { fetchJson } from "../lib/net";
import { viewingUnitedStates } from "../lib/usExtent";
import { GLOBE_RADIUS } from "./types";

interface Slot {
  mesh: Object3D | null;
  started: boolean;
}

const slots = new WeakMap<Object3D, Slot>();
let halo: typeof import("./haloLines") | undefined;

/**
 * US county lines, fetched only while the camera is close and over the
 * United States. They fade in later than state lines, and later still on
 * a phone. Owned by a dynamic chunk so the entry bundle stays put.
 */
export function syncUsCounties(
  group: Object3D,
  camera: PerspectiveCamera,
  viewportWidthPx = BORDER_DESKTOP_WIDTH
): void {
  const distance = camera.position.length();
  const opacity = countyLineOpacity(distance, viewportWidthPx);
  const { lat, lon } = vector3ToGeodeticLatLng(camera.position);
  const overUs = viewingUnitedStates(lat, lon);
  const slot = slots.get(group) ?? { mesh: null, started: false };
  if (!slots.has(group)) slots.set(group, slot);

  const show = overUs && opacity > 0.02;
  if (slot.mesh) {
    slot.mesh.visible = show;
    if (show && halo) halo.setHaloOpacity(slot.mesh, opacity);
  }
  // The fetch leads the fade by a little. Looking away, or zooming back
  // out, leaves the file alone.
  if (!overUs || distance >= COUNTY_ARM_DISTANCE) return;
  if (slot.mesh || slot.started) return;
  slot.started = true;
  void load(group, slot);
}

async function load(group: Object3D, slot: Slot): Promise<void> {
  try {
    const lines = parseBorderLines(
      await fetchJson<unknown>(
        `${import.meta.env.BASE_URL}data/us-counties.json`
      )
    );
    halo ??= await import("./haloLines");
    const mesh = halo.haloLineMesh(lines, GLOBE_RADIUS * 1.0036, {
      widthPx: COUNTY_BORDER_WIDTH_PX,
      core: BORDER_CORE,
      halo: BORDER_HALO,
      casing: COUNTY_BORDER_CASING,
    });
    if (!mesh) return;
    mesh.visible = false;
    slot.mesh = mesh;
    group.add(mesh);
  } catch {
    slot.started = false;
  }
}
