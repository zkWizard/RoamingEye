import { Group, type PerspectiveCamera } from "three";
import type { LayerConfig, YearMonth } from "../lib/timeline";
import { ICONS } from "../ui/icons";
import { SETTINGS_COPY } from "../ui/settingsCopy";
import type { MapOverlay } from "./types";
import type { TiledImageryOverlay } from "./TiledImageryOverlay";

type Coverage = { requested: number; loaded: number; failed: number };

/**
 * Sharp tiles share NASA's connection with the small first image. Hold the
 * class until that image is on the globe, then stream.
 */
let hdGate: Promise<void> | null = null;
let openHdGate: (() => void) | null = null;
/** History sampling needs the NASA connection. Hold new sharp tiles until it ends. */
let holdForSample = false;

export function holdHdTilesForSample(on: boolean): void {
  holdForSample = on;
}

export function releaseHdTiles(): void {
  if (!hdGate) {
    hdGate = Promise.resolve();
    return;
  }
  openHdGate?.();
}

function waitForHdGate(): Promise<void> {
  hdGate ??= new Promise((resolve) => {
    openHdGate = () => {
      openHdGate = null;
      resolve();
    };
  });
  return hdGate;
}

/**
 * Toolbar shell for sharper imagery. The tile class stays out of the first
 * script; the shell is what the scene and the menu hold.
 */
export function lazyHdTiles(maxAnisotropy: number): MapOverlay & {
  setView(layer: LayerConfig, ym: YearMonth): void;
  onVisibleCoverageChange(listener: (coverage: Coverage) => void): void;
  setCoverOpacity(opacity: number): void;
} {
  const object = new Group();
  object.name = "hd-tiles";
  object.visible = false;
  let impl: TiledImageryOverlay | undefined;
  let pending: Promise<TiledImageryOverlay> | undefined;
  let view: { layer: LayerConfig; ym: YearMonth } | undefined;
  let listener: ((coverage: Coverage) => void) | undefined;
  let coverOpacity = 1;

  const load = (): Promise<TiledImageryOverlay> => {
    pending ??= waitForHdGate()
      .then(() => import("./TiledImageryOverlay"))
      .then(({ TiledImageryOverlay: Tiles }) => {
        const next = new Tiles(maxAnisotropy);
        // The shell's visibility is what the toolbar toggles. The class
        // starts hidden, which would hide the tiles even after the shell
        // is shown.
        next.object.visible = true;
        object.add(next.object);
        if (view) next.setView(view.layer, view.ym);
        if (listener) next.onVisibleCoverageChange(listener);
        next.setCoverOpacity(coverOpacity);
        impl = next;
        return next;
      })
      .catch((err: unknown) => {
        pending = undefined;
        throw err;
      });
    return pending;
  };

  return {
    id: "hd",
    label: SETTINGS_COPY.sharp.label,
    detail: SETTINGS_COPY.sharp.detail,
    group: "settings",
    icon: ICONS.hd,
    object,
    defaultOn: true,
    ensureLoaded() {
      return load().then(() => undefined);
    },
    setView(layer, ym) {
      view = { layer, ym };
      impl?.setView(layer, ym);
    },
    onVisibleCoverageChange(next) {
      listener = next;
      impl?.onVisibleCoverageChange(next);
    },
    setCoverOpacity(opacity) {
      coverOpacity = opacity;
      impl?.setCoverOpacity(opacity);
    },
    update(camera: PerspectiveCamera, viewportHeightPx: number) {
      if (!impl || holdForSample) return;
      // The toolbar toggles the shell. The class only fetches while its
      // own object is visible, so the child has to follow the shell.
      impl.object.visible = object.visible;
      impl.update(camera, viewportHeightPx);
    },
  };
}
