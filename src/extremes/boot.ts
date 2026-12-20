import type { PerspectiveCamera } from "three";
import { dismissComparePlaces } from "../ui/comparePlacesBridge";
import { claimExperience, registerExperience } from "../ui/experienceExclusive";
import "./extremes.css";
import { EARTH_EXTREMES, extremeById, type EarthExtreme } from "./data";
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
  camera: PerspectiveCamera;
  canvas: HTMLCanvasElement;
}

let hostRef: ExtremeHost | undefined;
let panel: ExtremePanel | undefined;
let marker: ExtremeMarker | undefined;
let filter: ExtremeFilter = "all";
let currentId = EARTH_EXTREMES[0]?.id ?? "everest";
let jumpToken = 0;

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
  const start = extremeId && extremeById(extremeId) ? extremeId : currentId;
  await goTo(start);
}

export function closeExtremes(): void {
  jumpToken += 1;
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
  hostRef.flyTo(extreme.lat, extreme.lon, extreme.distance, {
    pitch: extreme.pitch,
    heading: extreme.heading,
  });
  marker.show(extreme.name, extreme.lat, extreme.lon);
  panel.show(extreme, list, filter);
  hostRef.announce(`${extreme.badge}. ${extreme.name}. ${extreme.stat}`);
  await hostRef.whenFlightDone();
  if (token !== jumpToken) return;
}
