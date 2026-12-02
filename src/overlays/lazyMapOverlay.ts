import { Group, type PerspectiveCamera } from "three";
import { ICONS } from "../ui/icons";
import {
  once,
  type HoverLineSource,
  type HoverPointSource,
  type MapOverlay,
} from "./types";

type Hoverable = {
  hoverSource?: HoverPointSource | HoverLineSource;
};

/**
 * A toolbar overlay whose class loads the first time it is turned on.
 * The shell is what the scene and the menu hold, so the entry chunk does
 * not import the overlay module.
 */
export function lazyMapOverlay(
  meta: Pick<MapOverlay, "id" | "label" | "icon"> &
    Partial<Pick<MapOverlay, "detail" | "group">>,
  load: () => Promise<MapOverlay>
): MapOverlay & Hoverable {
  const object = new Group();
  object.visible = false;
  let impl: (MapOverlay & Hoverable) | undefined;

  const ensureLoaded = once(async () => {
    const next = (await load()) as MapOverlay & Hoverable;
    // The class fetch is only the first half. The overlay's own ensureLoaded
    // is the data fetch the toolbar's waiting state has to cover.
    if (next.ensureLoaded) await next.ensureLoaded();
    next.object.visible = true;
    object.add(next.object);
    impl = next;
  });

  return {
    ...meta,
    object,
    ensureLoaded,
    update(
      camera: PerspectiveCamera,
      viewportHeightPx: number,
      pitchDeg?: number,
      anchor?: "sphere" | "terrain"
    ): void {
      impl?.update?.(camera, viewportHeightPx, pitchDeg, anchor);
    },
    pick(x, y, camera, viewportWidth, viewportHeight) {
      if (!object.visible) return null;
      return impl?.pick?.(x, y, camera, viewportWidth, viewportHeight) ?? null;
    },
    nearbyBundle() {
      return impl?.nearbyBundle?.() ?? null;
    },
    get hoverSource() {
      return impl?.hoverSource;
    },
  };
}

/** Country borders. Off until the visitor turns the layer on. */
export function lazyBorders(): MapOverlay {
  return lazyMapOverlay(
    {
      id: "borders",
      label: "Borders",
      detail: "Coastlines and borders on the data",
      icon: ICONS.borders,
    },
    () => import("./BordersOverlay").then((mod) => new mod.BordersOverlay())
  );
}

/** Major cities. Off until the visitor turns the layer on. */
export function lazyCities(): MapOverlay & { hoverSource?: HoverPointSource } {
  return lazyMapOverlay(
    { id: "cities", label: "Cities", icon: ICONS.cities },
    () => import("./CitiesOverlay").then((mod) => new mod.CitiesOverlay())
  ) as MapOverlay & { hoverSource?: HoverPointSource };
}

/** Plate boundaries. Off until the visitor turns the layer on. */
export function lazyPlateBoundaries(): MapOverlay & {
  hoverSource?: HoverLineSource;
} {
  return lazyMapOverlay(
    { id: "plates", label: "Plates", icon: ICONS.plates },
    () =>
      import("./PlateBoundariesOverlay").then(
        (mod) => new mod.PlateBoundariesOverlay()
      )
  ) as MapOverlay & { hoverSource?: HoverLineSource };
}

/** Holocene volcanoes. Off until the visitor turns the layer on. */
export function lazyVolcanoes(): MapOverlay & {
  hoverSource?: HoverPointSource;
} {
  return lazyMapOverlay(
    { id: "volcanoes", label: "Volcanoes", icon: ICONS.volcanoes },
    () => import("./VolcanoesOverlay").then((mod) => new mod.VolcanoesOverlay())
  ) as MapOverlay & { hoverSource?: HoverPointSource };
}

/** Time-zone boundaries. Off until the visitor turns the layer on. */
export function lazyTimeZones(): MapOverlay & Hoverable {
  return lazyMapOverlay(
    {
      id: "timezones",
      label: "Time zones",
      detail: "UTC offset of each region",
      icon: ICONS.timezones,
    },
    () => import("./TimeZonesOverlay").then((mod) => new mod.TimeZonesOverlay())
  );
}
