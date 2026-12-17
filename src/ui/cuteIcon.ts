import type { TurnableCamera, TurnableControls } from "../explore/idleSpin";

/**
 * Lazy Cute Icons. The drawings and the spring player live in their own
 * chunk (`src/vendor/cute-icons`). This module only remembers which slot
 * wants which picture, so the entry chunk stays small.
 *
 * Sounds stay off. The player itself skips motion when the reader prefers
 * reduced motion, and the picture stays a still outline.
 */

export const CUTE_ICON_IDS = [
  "leaf",
  "thermometer",
  "droplet",
  "snowflake",
  "cloud",
  "map",
  "mountain-peak",
  "heartbeat-monitor",
  "volcano",
  "flame",
  "cloud-lightning",
  "office-building",
  "pencil",
  "video-cam",
  "wind-gust",
  "hourglass",
  "map-pin",
] as const;

export type CuteIconId = (typeof CUTE_ICON_IDS)[number];

let engine: Promise<typeof import("../vendor/cute-icons/mount")> | undefined;

function loadEngine(): Promise<typeof import("../vendor/cute-icons/mount")> {
  engine ??= import("../vendor/cute-icons/mount");
  return engine;
}

/** Fill `slot` with one outline icon. Safe to call before the slot is shown. */
export function mountCuteIcon(
  slot: HTMLElement,
  id: CuteIconId,
  size: number
): void {
  slot.classList.add("cute-icon");
  slot.setAttribute("aria-hidden", "true");
  slot.style.setProperty("--cute-icon-size", `${size}px`);
  void loadEngine().then((mod) => {
    if (!slot.isConnected) return;
    mod.mountCuteIcon(slot, id, size);
  });
}

/**
 * A sized box for a new slot. Existing buttons already size their icon
 * span, so they should not use this or a later rule can show an icon the
 * phone layout hides on purpose.
 */
export function cuteIconBox(id: CuteIconId, size: number): HTMLSpanElement {
  const slot = document.createElement("span");
  slot.className = "cute-icon cute-icon--box";
  mountCuteIcon(slot, id, size);
  return slot;
}

/**
 * Mount the Explore row. This lives here because the first script already
 * imports this module after the picture. A second import would add the
 * row's files to that script. The name is one letter for the same reason.
 */
export function g(
  camera: TurnableCamera,
  controls: TurnableControls,
  flyer: { isFlying: boolean },
  momentum: { isCoasting: boolean },
  tilted: () => boolean,
  dismiss: (options?: { flattenPhone?: boolean }) => void,
  fly: (
    lat: number,
    lon: number,
    distance: number,
    duration?: number,
    gaze?: { pitch: number; heading: number }
  ) => void
): Promise<(dt: number) => void> {
  return import("../explore/boot").then((m) =>
    m.mountExplore(camera, controls, flyer, momentum, tilted, dismiss, fly)
  );
}

/** Replace fallback drawings already marked in the page (`data-cute-icon`). */
export function decorateCuteIcons(root: ParentNode = document): void {
  const slots = root.querySelectorAll<HTMLElement>("[data-cute-icon]");
  for (const slot of slots) {
    const id = slot.dataset.cuteIcon;
    if (!isCuteIconId(id)) continue;
    const size = Number(slot.dataset.cuteSize ?? "16");
    delete slot.dataset.cuteIcon;
    mountCuteIcon(slot, id, Number.isFinite(size) ? size : 16);
  }
}

function isCuteIconId(id: string | undefined): id is CuteIconId {
  return CUTE_ICON_IDS.some((known) => known === id);
}
