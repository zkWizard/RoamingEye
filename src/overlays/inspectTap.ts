import type { Object3D, PerspectiveCamera } from "three";
import type { MapOverlay, OverlaySelection } from "./types";

/** Layers that open the plain marker card instead of the satellite follow card. */
export const MARKER_INSPECT_IDS: ReadonlySet<string> = new Set([
  "quakes",
  "volcanoes",
  "cities",
]);

const claimed = new WeakSet<Event>();

export function markerTapClaimed(event: Event): boolean {
  return claimed.has(event);
}

export function claimMarkerTap(event: Event): void {
  claimed.add(event);
}

export interface MarkerInspectHost {
  canvas: HTMLCanvasElement;
  camera: PerspectiveCamera;
  scene: { add(object: Object3D): void };
  overlays: () => readonly MapOverlay[];
  /** True when a tap belongs to something else, such as the region drawer. */
  quiet?: () => boolean;
  /** A quake, volcano, or city was tapped, or the tap missed. */
  onInspect?: (selection: OverlaySelection | null) => void;
}

interface MarkerInspectApi {
  showMarkerInspect(
    selection: OverlaySelection,
    scene: { add(object: Object3D): void }
  ): void;
  hideMarkerInspect(): void;
}

/**
 * The first-visit welcome owns the globe. A tap there stops the story; it
 * must not also open a marker card.
 */
export function welcomeInspectBlocked(): boolean {
  if (typeof document === "undefined") return false;
  if (document.getElementById("app")?.classList.contains("is-welcome")) {
    return true;
  }
  const intro = document.getElementById("intro");
  return intro !== null && intro.hidden === false;
}

function pickInspectable(
  overlays: readonly MapOverlay[],
  x: number,
  y: number,
  camera: PerspectiveCamera,
  width: number,
  height: number
): OverlaySelection | null {
  let best: OverlaySelection | null = null;
  for (const overlay of overlays) {
    if (!MARKER_INSPECT_IDS.has(overlay.id)) continue;
    if (!overlay.object.visible || !overlay.pick) continue;
    const hit = overlay.pick(x, y, camera, width, height);
    if (!hit) continue;
    if (!best || hit.screenDist < best.screenDist) best = hit;
  }
  return best;
}

/**
 * Tap a quake, volcano, or city. The card chunk loads on the first hit.
 * A hit is claimed so the probe chart does not open on the same tap.
 */
export function installMarkerInspect(host: MarkerInspectHost): void {
  let down: { x: number; y: number } | null = null;
  let dragged = false;
  let api: MarkerInspectApi | null = null;
  let loading: Promise<MarkerInspectApi> | null = null;
  let generation = 0;

  const loadApi = (): Promise<MarkerInspectApi> =>
    (loading ??= import("./markerInspect").then((mod) => {
      api = mod;
      return mod;
    }));

  host.canvas.addEventListener(
    "pointerdown",
    (event) => {
      if (event.button !== 0) return;
      down = { x: event.clientX, y: event.clientY };
      dragged = false;
    },
    true
  );
  host.canvas.addEventListener(
    "pointermove",
    (event) => {
      if (!down) return;
      if (Math.hypot(event.clientX - down.x, event.clientY - down.y) > 10) {
        dragged = true;
      }
    },
    true
  );
  host.canvas.addEventListener(
    "pointerup",
    (event) => {
      const start = down;
      const moved = dragged;
      down = null;
      if (!start || moved || event.button !== 0) return;
      if (welcomeInspectBlocked() || host.quiet?.()) return;
      const rect = host.canvas.getBoundingClientRect();
      const hit = pickInspectable(
        host.overlays(),
        event.clientX - rect.left,
        event.clientY - rect.top,
        host.camera,
        rect.width,
        rect.height
      );
      const gen = ++generation;
      if (!hit) {
        host.onInspect?.(null);
        if (!api && !loading) return;
        void loadApi().then((mod) => {
          if (gen !== generation) return;
          mod.hideMarkerInspect();
        });
        return;
      }
      claimMarkerTap(event);
      host.onInspect?.(hit);
      void loadApi().then((mod) => {
        if (gen !== generation) return;
        mod.showMarkerInspect(hit, host.scene);
      });
    },
    true
  );
}
