import type { PerspectiveCamera } from "three";
import { Vector3 } from "three";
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
  placeMiss,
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

let hostRef: ExtremeHost | undefined;
let panel: ExtremePanel | undefined;
let marker: ExtremeMarker | undefined;
let filter: ExtremeFilter = "all";
let currentId = EARTH_EXTREMES[0]?.id ?? "everest";
let jumpToken = 0;
let frameSeq = 0;
let watching = false;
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
  const start = extremeId && extremeById(extremeId) ? extremeId : currentId;
  await goTo(start);
}

export function closeExtremes(): void {
  jumpToken += 1;
  frameSeq += 1;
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
  currentId = extreme.id;
  const token = ++jumpToken;
  hostRef.showPhoto();
  hostRef.flyTo(
    extreme.lat,
    extreme.lon,
    flightDistance(extreme),
    frameGaze(extreme)
  );
  marker.show(extreme.name, extreme.lat, extreme.lon);
  panel.show(extreme, list, filter);
  hostRef.announce(`${extreme.badge}. ${extreme.name}. ${extreme.stat}`);
  await hostRef.whenFlightDone();
  if (token !== jumpToken) return;
  await framePlace(extreme, token);
}

async function framePlace(extreme: EarthExtreme, token: number): Promise<void> {
  if (!hostRef || !panel) return;
  const seq = ++frameSeq;
  const gaze = frameGaze(extreme);
  const polar = Math.abs(extreme.lat) >= 68;
  let distance = flightDistance(extreme);
  let damp = startDamp(extreme);
  let aim = { lat: extreme.lat, lon: extreme.lon };
  const stale = () => token !== jumpToken || seq !== frameSeq || !panel?.isOpen;
  for (let pass = 0; pass < 12; pass += 1) {
    await nextFrame();
    if (stale() || !hostRef || !panel) return;
    const band = openMapBand(panel.root);
    if (!bandIsUsable(band)) return;
    const place = projectPlace(extreme);
    if (!place) {
      distance = Math.min(distance + 0.16, 2.4);
      hostRef.flyTo(extreme.lat, extreme.lon, distance, gaze);
      aim = { lat: extreme.lat, lon: extreme.lon };
      damp = Math.max(0.18, damp * 0.7);
      await hostRef.whenFlightDone();
      if (stale()) return;
      continue;
    }
    if (placeFitsBand(place, band)) return;
    const before = placeMiss(place, band);
    const rect = hostRef.canvas.getBoundingClientRect();
    const view = { x: rect.width / 2, y: rect.height / 2 };
    const pickAt = nearerPick(pickPointForBand(place, band, view), view, damp);
    const hit = pickOnGlobe(pickAt, view, rect);
    if (hit) {
      hostRef.flyTo(hit.lat, hit.lon, distance, gaze);
    } else {
      distance = Math.min(distance + 0.16, 2.4);
      hostRef.flyTo(aim.lat, aim.lon, distance, gaze);
    }
    await hostRef.whenFlightDone();
    if (stale() || !hostRef) return;
    if (!hit) {
      damp = Math.max(0.18, damp * 0.7);
      continue;
    }
    await nextFrame();
    const after = projectPlace(extreme);
    const afterBand = openMapBand(panel.root);
    const sidewaysLimit = polar ? 72 : 42;
    const sideways =
      !!after &&
      place.x >= band.left &&
      place.x <= band.right &&
      Math.abs(after.x - place.x) > sidewaysLimit;
    const afterMiss = after ? placeMiss(after, afterBand) : before + 99;
    const improved = !!after && afterMiss < before - 4;
    const drifted =
      !after ||
      after.x < -20 ||
      after.y < -20 ||
      after.x > rect.width + 20 ||
      after.y > rect.height + 20 ||
      (!improved && (sideways || afterMiss > before + 12));
    if (!drifted) {
      aim = hit;
      damp = Math.min(1, damp + 0.12);
      continue;
    }
    hostRef.flyTo(aim.lat, aim.lon, distance, gaze);
    damp = Math.max(0.16, damp * 0.55);
    await hostRef.whenFlightDone();
    if (stale()) return;
  }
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

function startDamp(extreme: EarthExtreme): number {
  const phone = window.matchMedia("(max-width: 540px)").matches;
  if (Math.abs(extreme.lat) >= 68) return phone ? 0.24 : 0.55;
  return phone ? 0.62 : 0.88;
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
  consider("#controls", "bottom");
  consider(".overlay--bottom", "bottom");
  const phone = window.matchMedia("(max-width: 540px)").matches;
  if (phone) {
    consider(".extremes", "bottom");
    consider(".satellite-status, .photo-status, #imagery-status", "top");
  } else {
    consider(".extremes", "left");
    consider(".toolbar", "right");
    consider(".view-cards, #view-cards, .card-rail", "right");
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
  window.addEventListener("resize", () => {
    if (!panel?.isOpen) return;
    const extreme = extremeById(currentId);
    if (extreme) void framePlace(extreme, jumpToken);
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

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => resolve());
  });
}
