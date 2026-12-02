import type { Group, PerspectiveCamera } from "three";
import type { MapOverlay } from "../../overlays/types";
import { ICONS } from "../../ui/icons";
import { once } from "../../overlays/types";
import type { FiresHost } from "./overlay";

/**
 * Toolbar entry for active fires. Hot spots, US outlines, and the card
 * load only after the visitor turns Active fires on.
 */
export function createLiveFiresOverlay(
  object: Group,
  host: FiresHost
): MapOverlay {
  let impl: MapOverlay | null = null;
  const loadOnce = once(() =>
    import("./boot").then(({ mountFiresOverlay }) =>
      mountFiresOverlay(object, host).then((overlay) => {
        impl = overlay;
      })
    )
  );
  return {
    id: "fires",
    label: "Active fires",
    detail: "Hot spots worldwide, US fire outlines",
    group: "live",
    icon: ICONS.fires,
    object,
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
