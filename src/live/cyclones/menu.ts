import type { Group, PerspectiveCamera } from "three";
import type { MapOverlay } from "../../overlays/types";
import { ICONS } from "../../ui/icons";
import { once } from "../../overlays/types";
import type { CyclonesHost } from "./overlay";

/**
 * Toolbar entry for NHC tropical cyclones. Track rendering and storm cards
 * load only after the visitor turns Cyclones on.
 */
export function createLiveCyclonesOverlay(
  object: Group,
  host: CyclonesHost
): MapOverlay {
  let impl: MapOverlay | null = null;
  const previewUrl =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("cyclonesPreview")
      ? `${import.meta.env.BASE_URL}data/cyclones-preview.json`
      : undefined;
  const loadOnce = once(() =>
    import("./boot").then(({ mountCyclonesOverlay }) =>
      mountCyclonesOverlay(object, host, previewUrl).then((overlay) => {
        impl = overlay;
      })
    )
  );
  return {
    id: "cyclones",
    label: "Cyclones",
    detail: "Active Atlantic and East Pacific storms",
    group: "live",
    icon: ICONS.cyclones,
    object,
    reportsOwnLoadErrors: true,
    ensureLoaded() {
      return loadOnce();
    },
    pick(
      clientX: number,
      clientY: number,
      camera: PerspectiveCamera,
      viewportWidth: number,
      viewportHeight: number
    ) {
      return (
        impl?.pick?.(clientX, clientY, camera, viewportWidth, viewportHeight) ??
        null
      );
    },
    update(camera: PerspectiveCamera) {
      impl?.update?.(camera, 0);
    },
    nearbyBundle() {
      return impl?.nearbyBundle?.() ?? null;
    },
  };
}
