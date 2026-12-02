import type { Group, PerspectiveCamera } from "three";
import type { MapOverlay } from "../../overlays/types";
import { ICONS } from "../../ui/icons";
import type { TodayEarthDrape } from "./drape";

/**
 * Toolbar entry for Today's Earth. The tile drape loads only after the
 * visitor turns the layer on.
 */
export function createTodayEarthOverlay(
  object: Group,
  maxAnisotropy = 1
): MapOverlay {
  let impl: TodayEarthDrape | null = null;
  let loading: Promise<TodayEarthDrape> | null = null;

  const load = (): Promise<TodayEarthDrape> => {
    loading ??= import("./boot")
      .then(({ mountTodayEarth }) => {
        impl = mountTodayEarth(object, maxAnisotropy);
        return impl;
      })
      .catch((err: unknown) => {
        loading = null;
        throw err;
      });
    return loading;
  };

  return {
    id: "today-earth",
    label: "Today's Earth",
    detail: "Yesterday's colour satellite photo",
    group: "live",
    icon: ICONS.today,
    object,
    ensureLoaded() {
      return load().then((drape) => drape.activate());
    },
    update(camera: PerspectiveCamera, viewportHeightPx: number) {
      impl?.update(camera, viewportHeightPx);
    },
  };
}
