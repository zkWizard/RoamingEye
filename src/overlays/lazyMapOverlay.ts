import { Group, type PerspectiveCamera } from "three";
import type { EarthquakesOverlay } from "./EarthquakesOverlay";
import { BORDER_LINE_WORDS } from "../lib/borderStyle";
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
      detail: BORDER_LINE_WORDS,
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
    {
      id: "plates",
      label: "Earth's plates",
      detail: "Where Earth's plates meet",
      icon: ICONS.plates,
    },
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
    {
      id: "volcanoes",
      label: "Volcanoes",
      detail: "Mountains that can erupt",
      icon: ICONS.volcanoes,
    },
    () => import("./VolcanoesOverlay").then((mod) => new mod.VolcanoesOverlay())
  ) as MapOverlay & { hoverSource?: HoverPointSource };
}

/** Warm and cool ocean currents. Off until the visitor turns the layer on. */
export function lazyOceanCurrents(): MapOverlay {
  return lazyMapOverlay(
    {
      id: "currents",
      label: "Ocean currents",
      detail: "Warm and cool flows on the sea",
      icon: ICONS.currents,
    },
    () =>
      import("../currents/OceanCurrentsOverlay").then(
        (mod) => new mod.OceanCurrentsOverlay()
      )
  );
}

/** Time-zone boundaries. Off until the visitor turns the layer on. */
export function lazyTimeZones(): MapOverlay & Hoverable {
  return lazyMapOverlay(
    {
      id: "timezones",
      label: "Time zones",
      detail: "Local time in each band",
      icon: ICONS.timezones,
    },
    () => import("./TimeZonesOverlay").then((mod) => new mod.TimeZonesOverlay())
  );
}

/**
 * Earthquakes stay off the first globe. Three hover slots match the
 * magnitude buckets in lib/earthquakes.ts (strong, moderate, and the rest).
 * The class, the feed card, and the glow load with the first toggle.
 */
const QUAKE_HOVER_SLOTS = 3;
const EMPTY_QUAKE_HOVER: Array<HoverPointSource | undefined> = Array.from(
  { length: QUAKE_HOVER_SLOTS },
  () => undefined
);

type QuakeShell = Pick<
  EarthquakesOverlay,
  "hoverSources" | "showForAnswer" | "snapshot" | "ensureLoaded"
>;

export function lazyEarthquakes(): MapOverlay & QuakeShell {
  const object = new Group();
  object.name = "earthquakes";
  object.visible = false;
  // Today's Earth is its own group. A later order keeps the marks on top
  // of that photo, the same order the class sets on its own object.
  object.renderOrder = 2;
  let impl: EarthquakesOverlay | undefined;
  let pending: Promise<EarthquakesOverlay> | undefined;
  let answerWanted: Parameters<EarthquakesOverlay["showForAnswer"]>[0] = null;

  const load = (): Promise<NonNullable<typeof impl>> => {
    pending ??= import("./EarthquakesOverlay")
      .then((mod) => {
        const next = new mod.EarthquakesOverlay();
        next.object.visible = true;
        object.add(next.object);
        impl = next;
        if (answerWanted) next.showForAnswer(answerWanted);
        return next;
      })
      .catch((err: unknown) => {
        pending = undefined;
        throw err;
      });
    return pending;
  };

  return {
    id: "quakes",
    label: "Earthquakes",
    detail: "Last 30 days (live)",
    icon: ICONS.quakes,
    object,
    get hoverSources() {
      return impl?.hoverSources ?? EMPTY_QUAKE_HOVER;
    },
    get snapshot() {
      return impl?.snapshot ?? null;
    },
    showForAnswer(wanted) {
      answerWanted = wanted;
      impl?.showForAnswer(wanted);
    },
    ensureLoaded() {
      return load().then((next) => next.ensureLoaded());
    },
    update() {
      if (!impl) return;
      // The toolbar toggles the shell. The feed card follows the class
      // object's own visible flag, so the child has to follow the shell.
      impl.object.visible = object.visible;
      impl.update();
    },
    pick(x, y, camera, viewportWidth, viewportHeight) {
      if (!object.visible) return null;
      return impl?.pick?.(x, y, camera, viewportWidth, viewportHeight) ?? null;
    },
    nearbyBundle() {
      return impl?.nearbyBundle?.() ?? null;
    },
  };
}
