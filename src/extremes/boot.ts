import type { PerspectiveCamera } from "three";
import { Quaternion, Vector3 } from "three";
import { applyPose } from "../lib/cameraPose";
import { ellipsoidRadiusUnits } from "../lib/cameraZoom";
import { globeLatitude, latLngToVector3 } from "../lib/geo";
import { dismissComparePlaces } from "../ui/comparePlacesBridge";
import { claimExperience, registerExperience } from "../ui/experienceExclusive";
import "./extremes.css";
import { EARTH_EXTREMES, extremeById, type EarthExtreme } from "./data";
import {
  bandIsUsable,
  nearerPick,
  pickPointForBand,
  placeFitsBand,
  screenToNdc,
  type ScreenBand,
  type ScreenPoint,
} from "./frame";
import { ExtremeMarker } from "./marker";
import {
  filterExtremes,
  randomExtreme,
  stepExtreme,
  type ExtremeFilter,
} from "./nav";
import { ExtremePanel } from "./panel";

export interface ExtremeGaze {
  pitch: number;
  heading: number;
}

/** App hooks the lazy extremes chunk needs. Kept small so main.ts stays lean. */
export interface ExtremeHost {
  flyTo: (
    lat: number,
    lon: number,
    distance: number,
    gaze: ExtremeGaze
  ) => void;
  whenFlightDone: () => Promise<void>;
  showPhoto: () => void;
  announce: (message: string) => void;
  pick: (ndcX: number, ndcY: number) => { lat: number; lon: number } | null;
  camera: PerspectiveCamera;
  canvas: HTMLCanvasElement;
}

interface SavedCamera {
  position: Vector3;
  quaternion: Quaternion;
  up: Vector3;
}

let hostRef: ExtremeHost | undefined;
let panel: ExtremePanel | undefined;
let marker: ExtremeMarker | undefined;
let filter: ExtremeFilter = "all";
let currentId = EARTH_EXTREMES[0]?.id ?? "everest";
let jumpToken = 0;
let watching = false;
let visitorMoved = false;
const scratch = new Vector3();

/**
 * Open Earth's Extremes. Pass an id to land on that record, or omit it to
 * start at the highest peak.
 */
export async function openExtremes(
  host: ExtremeHost,
  extremeId?: string
): Promise<void> {
  hostRef = host;
  registerExperience("extremes", closeExtremes);
  claimExperience("extremes");
  dismissComparePlaces();
  panel ??= new ExtremePanel({
    onPick: (id) => {
      void goTo(id);
    },
    onPrev: () => {
      const next = stepExtreme(visible(), currentId, -1);
      if (next) void goTo(next.id);
    },
    onNext: () => {
      const next = stepExtreme(visible(), currentId, 1);
      if (next) void goTo(next.id);
    },
    onRandom: () => {
      const next = randomExtreme(visible(), currentId);
      if (next) void goTo(next.id);
    },
    onFilter: (next) => {
      filter = next;
      const list = visible();
      const keep = list.some((extreme) => extreme.id === currentId)
        ? currentId
        : list[0]?.id;
      if (keep) void goTo(keep);
    },
    onClose: () => closeExtremes(),
  });
  marker ??= new ExtremeMarker(host.camera, host.canvas);
  watchChrome();
  if (extremeId && extremeById(extremeId)) {
    const chosen = extremeById(extremeId);
    if (chosen && filter !== "all" && chosen.category !== filter) {
      filter = chosen.category;
    }
  }
  const start = extremeId && extremeById(extremeId) ? extremeId : currentId;
  await goTo(start);
}

export function closeExtremes(): void {
  jumpToken += 1;
  visitorMoved = false;
  panel?.hide();
  marker?.hide();
}

function visible(): EarthExtreme[] {
  return filterExtremes(filter);
}

async function goTo(id: string): Promise<void> {
  if (!hostRef || !panel || !marker) return;
  const list = visible();
  const extreme =
    list.find((entry) => entry.id === id) ??
    extremeById(id) ??
    list[0] ??
    EARTH_EXTREMES[0];
  if (!extreme) return;
  if (filter !== "all" && extreme.category !== filter) {
    filter = extreme.category;
  }
  currentId = extreme.id;
  const token = ++jumpToken;
  visitorMoved = false;
  hostRef.showPhoto();
  marker.show(extreme.name, extreme.lat, extreme.lon);
  panel.show(extreme, visible(), filter);
  hostRef.announce(`${extreme.badge}. ${extreme.name}. ${extreme.stat}`);
  await settleCard(panel.root);
  if (token !== jumpToken || visitorMoved || !hostRef || !panel) return;
  const framed = framedAim(extreme);
  if (token !== jumpToken || visitorMoved || !hostRef) return;
  hostRef.flyTo(framed.lat, framed.lon, framed.distance, framed.gaze);
  await hostRef.whenFlightDone();
}

/**
 * Work out the look-at that puts the record in the open map, then fly there
 * once. The trial poses stay off screen, so the visitor sees one flight.
 */
function framedAim(extreme: EarthExtreme): {
  lat: number;
  lon: number;
  distance: number;
  gaze: ExtremeGaze;
} {
  const gaze = frameGaze(extreme);
  let distance = flightDistance(extreme);
  let aim = { lat: extreme.lat, lon: extreme.lon };
  if (!hostRef || !panel) {
    return { ...aim, distance, gaze };
  }
  const saved = saveCamera(hostRef.camera);
  try {
    for (let pass = 0; pass < 8; pass += 1) {
      poseLanding(aim.lat, aim.lon, distance, gaze);
      const band = openMapBand(panel.root);
      if (!bandIsUsable(band)) continue;
      const place = projectPlace(extreme);
      if (!place) {
        distance = Math.min(distance + 0.16, 2.4);
        aim = { lat: extreme.lat, lon: extreme.lon };
        continue;
      }
      if (placeFitsBand(place, band)) break;
      const rect = hostRef.canvas.getBoundingClientRect();
      const view = { x: rect.width / 2, y: rect.height / 2 };
      const pickAt = nearerPick(pickPointForBand(place, band, view), view, 1);
      const hit = pickOnGlobe(pickAt, view, rect);
      if (!hit) {
        distance = Math.min(distance + 0.16, 2.4);
        continue;
      }
      aim = hit;
    }
  } finally {
    restoreCamera(hostRef.camera, saved);
  }
  return { lat: aim.lat, lon: aim.lon, distance, gaze };
}

/** Wait until the card and open map stop moving, then measure once. */
function settleCard(card: HTMLElement): Promise<void> {
  return new Promise((resolve) => {
    let last = "";
    let stable = 0;
    let left = 24;
    const tick = (): void => {
      const box = card.getBoundingClientRect();
      const band = openMapBand(card);
      const key = [
        Math.round(box.top),
        Math.round(box.bottom),
        Math.round(band.top),
        Math.round(band.bottom),
      ].join(":");
      if (key === last && box.height > 2 && bandIsUsable(band)) stable += 1;
      else stable = 0;
      last = key;
      left -= 1;
      if (stable >= 3 || left <= 0) {
        resolve();
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function flightDistance(extreme: EarthExtreme): number {
  const phone = window.matchMedia("(max-width: 540px)").matches;
  const polar = Math.abs(extreme.lat) >= 68;
  let distance = extreme.distance;
  if (phone) distance += 0.22;
  if (polar) distance += 0.16;
  return Math.min(distance, 2.35);
}

function frameGaze(extreme: EarthExtreme): ExtremeGaze {
  const polar = Math.abs(extreme.lat) >= 68;
  return {
    pitch: polar ? Math.min(extreme.pitch, 7) : extreme.pitch,
    heading: extreme.heading,
  };
}

function poseLanding(
  lat: number,
  lon: number,
  distance: number,
  gaze: ExtremeGaze
): void {
  if (!hostRef) return;
  const globeLat = globeLatitude(lat);
  const surface = ellipsoidRadiusUnits(globeLat);
  applyPose(
    hostRef.camera,
    {
      lat: globeLat,
      lon,
      distance,
      pitch: gaze.pitch,
      heading: gaze.heading,
    },
    surface
  );
  hostRef.camera.updateMatrixWorld();
}

function saveCamera(camera: PerspectiveCamera): SavedCamera {
  return {
    position: camera.position.clone(),
    quaternion: camera.quaternion.clone(),
    up: camera.up.clone(),
  };
}

function restoreCamera(camera: PerspectiveCamera, saved: SavedCamera): void {
  camera.position.copy(saved.position);
  camera.quaternion.copy(saved.quaternion);
  camera.up.copy(saved.up);
  camera.updateMatrixWorld();
}

function pickOnGlobe(
  pickAt: ScreenPoint,
  view: ScreenPoint,
  rect: DOMRect
): { lat: number; lon: number } | null {
  if (!hostRef) return null;
  for (const amount of [1, 0.72, 0.48, 0.28]) {
    const point = nearerPick(pickAt, view, amount);
    const ndc = screenToNdc(point, rect.width, rect.height);
    if (ndc.x < -1.05 || ndc.x > 1.05 || ndc.y < -1.05 || ndc.y > 1.05) {
      continue;
    }
    const hit = hostRef.pick(ndc.x, ndc.y);
    if (hit) return hit;
  }
  return null;
}

function projectPlace(extreme: EarthExtreme): { x: number; y: number } | null {
  if (!hostRef) return null;
  const rect = hostRef.canvas.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return null;
  hostRef.camera.updateMatrixWorld();
  scratch.copy(latLngToVector3(globeLatitude(extreme.lat), extreme.lon, 1.012));
  scratch.project(hostRef.camera);
  if (scratch.z < -1 || scratch.z > 1) return null;
  return {
    x: ((scratch.x + 1) / 2) * rect.width,
    y: ((1 - scratch.y) / 2) * rect.height,
  };
}

function openMapBand(card: HTMLElement): ScreenBand {
  const width = window.innerWidth;
  const height = window.innerHeight;
  let left = 8;
  let top = 8;
  let right = width - 8;
  let bottom = height - 8;
  const consider = (
    selector: string,
    edge: "left" | "right" | "top" | "bottom"
  ) => {
    const el = document.querySelector(selector);
    if (!(el instanceof HTMLElement) || el.hidden) return;
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") return;
    const box = el.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) return;
    if (edge === "left") left = Math.max(left, box.right + 8);
    if (edge === "right") right = Math.min(right, box.left - 8);
    if (edge === "top") top = Math.max(top, box.bottom + 8);
    if (edge === "bottom") bottom = Math.min(bottom, box.top - 8);
  };
  consider(".overlay--top", "top");
  consider(".search", "top");
  consider("#actions", "top");
  consider("#controls", "bottom");
  consider(".overlay--bottom", "bottom");
  const phone = window.matchMedia("(max-width: 540px)").matches;
  if (phone) {
    consider(".extremes", "bottom");
  } else {
    consider(".extremes", "left");
    consider(".toolbar", "right");
    consider(".view-cards", "right");
  }
  if (card && !phone) {
    const box = card.getBoundingClientRect();
    if (box.width > 2) left = Math.max(left, box.right + 8);
  }
  return { left, top, right, bottom };
}

function watchChrome(): void {
  if (watching) return;
  watching = true;
  const markVisitor = (event: Event) => {
    if (!panel?.isOpen) return;
    if (event.target !== hostRef?.canvas) return;
    visitorMoved = true;
  };
  window.addEventListener("pointerdown", markVisitor, true);
  window.addEventListener("wheel", markVisitor, {
    capture: true,
    passive: true,
  });
  window.addEventListener("resize", () => {
    if (!panel?.isOpen || visitorMoved || !hostRef) return;
    const extreme = extremeById(currentId);
    if (!extreme) return;
    const place = projectPlace(extreme);
    const band = openMapBand(panel.root);
    if (place && placeFitsBand(place, band)) return;
    const token = jumpToken;
    const framed = framedAim(extreme);
    if (token !== jumpToken || visitorMoved || !hostRef) return;
    hostRef.flyTo(framed.lat, framed.lon, framed.distance, framed.gaze);
  });
  document.addEventListener(
    "click",
    (event) => {
      if (!panel?.isOpen) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest(".extremes")) return;
      if (
        target.closest(".view-card") ||
        target.closest("#surprise-me") ||
        target.closest(".surprise-me")
      ) {
        closeExtremes();
      }
    },
    true
  );
}
