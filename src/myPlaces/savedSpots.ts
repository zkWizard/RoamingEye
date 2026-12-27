import { PLAIN_LAYER_NAMES } from "../lib/plainLanguage";
import { LAYERS, type LayerId, type YearMonth } from "../lib/timeline";
import { encodeViewState, type ViewState } from "../lib/viewState";

/** localStorage key for the saved spots list. */
export const SAVED_SPOTS_KEY = "roamingeye:my-places";

/** Keep the list small enough for localStorage and a phone drawer. */
export const SAVED_SPOTS_LIMIT = 40;

const LABEL_MAX = 80;
const ID_MAX = 64;

export interface SavedSpotView {
  lat: number;
  lon: number;
  alt: number;
  pitch?: number;
  hdg?: number;
  layer?: LayerId;
  todayEarth?: boolean;
  photoBase?: boolean;
  month?: YearMonth;
}

export interface SavedSpot extends SavedSpotView {
  id: string;
  label: string;
  savedAt: number;
}

export interface SavedSpotDraft extends SavedSpotView {
  label: string;
}

export interface StarterSuggestion {
  id: string;
  title: string;
  detail: string;
  view: SavedSpotView & { label: string };
}

export const STARTER_SUGGESTIONS: readonly StarterSuggestion[] = [
  {
    id: "grand-canyon",
    title: "Grand Canyon",
    detail: "Satellite photo",
    view: {
      lat: 36.1069,
      lon: -112.1129,
      alt: 0.38,
      pitch: 30,
      hdg: -25,
      photoBase: true,
      label: "Grand Canyon · Satellite photo",
    },
  },
  {
    id: "nile-delta-night",
    title: "Nile Delta at night",
    detail: "Night lights",
    view: {
      lat: 30.05,
      lon: 31.24,
      alt: 0.38,
      pitch: 28,
      hdg: 8,
      layer: "nightlights",
      month: { year: 2016, month: 1 },
      label: "Nile Delta · Night lights",
    },
  },
  {
    id: "lake-mead",
    title: "Lake Mead",
    detail: "Surface water",
    view: {
      lat: 36.14,
      lon: -114.46,
      alt: 0.16,
      pitch: 26,
      hdg: 10,
      layer: "water",
      month: { year: 2026, month: 8 },
      label: "Lake Mead · Surface water",
    },
  },
];

export interface SpotStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** In-memory store used when localStorage is missing or throws. */
export function memorySpotStorage(
  seed: Record<string, string> = {}
): SpotStorage {
  const data = { ...seed };
  return {
    getItem(key) {
      return Object.hasOwn(data, key) ? data[key]! : null;
    },
    setItem(key, value) {
      data[key] = value;
    },
  };
}

/**
 * Wrap a browser store. Reads and writes that throw fall back to memory
 * so a private window still keeps spots for this visit.
 */
export function safeSpotStorage(
  store: SpotStorage | null | undefined
): SpotStorage {
  const memory = memorySpotStorage();
  if (!store) return memory;
  return {
    getItem(key) {
      try {
        const value = store.getItem(key);
        if (value !== null) memory.setItem(key, value);
        return value;
      } catch {
        return memory.getItem(key);
      }
    },
    setItem(key, value) {
      memory.setItem(key, value);
      try {
        store.setItem(key, value);
      } catch {
        // Private mode or a full quota: the visit still has the list.
      }
    },
  };
}

export function browserSpotStorage(): SpotStorage {
  try {
    if (typeof localStorage === "undefined") return memorySpotStorage();
    return safeSpotStorage(localStorage);
  } catch {
    return memorySpotStorage();
  }
}

function isLayerId(value: string): value is LayerId {
  return Object.hasOwn(LAYERS, value);
}

function isCoord(value: number, limit: number): boolean {
  return Number.isFinite(value) && Math.abs(value) <= limit;
}

function cleanLabel(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().replace(/\s+/g, " ");
  if (!trimmed || trimmed.length > LABEL_MAX) return null;
  for (let i = 0; i < trimmed.length; i++) {
    const code = trimmed.charCodeAt(i);
    if (code <= 31 || code === 127) return null;
  }
  return trimmed;
}

function parseMonth(value: unknown): YearMonth | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const month = value as Record<string, unknown>;
  const year = typeof month.year === "number" ? month.year : NaN;
  const mon = typeof month.month === "number" ? month.month : NaN;
  const day = typeof month.day === "number" ? month.day : undefined;
  if (
    !Number.isInteger(year) ||
    year < 1900 ||
    year > 2200 ||
    !Number.isInteger(mon) ||
    mon < 1 ||
    mon > 12
  ) {
    return undefined;
  }
  if (day !== undefined && Number.isInteger(day) && day >= 1 && day <= 31) {
    return { year, month: mon, day };
  }
  return { year, month: mon };
}

function parseSpot(value: unknown): SavedSpot | null {
  if (typeof value !== "object" || value === null) return null;
  const spot = value as Record<string, unknown>;
  const id =
    typeof spot.id === "string" &&
    spot.id.length > 0 &&
    spot.id.length <= ID_MAX
      ? spot.id
      : null;
  const label = cleanLabel(spot.label);
  const lat = typeof spot.lat === "number" ? spot.lat : NaN;
  const lon = typeof spot.lon === "number" ? spot.lon : NaN;
  const alt = typeof spot.alt === "number" ? spot.alt : NaN;
  const savedAt = typeof spot.savedAt === "number" ? spot.savedAt : NaN;
  if (!id || !label) return null;
  if (!isCoord(lat, 90) || !isCoord(lon, 180)) return null;
  if (!Number.isFinite(alt) || alt <= -0.02 || alt > 20) return null;
  if (!Number.isFinite(savedAt) || savedAt <= 0) return null;

  const out: SavedSpot = { id, label, savedAt, lat, lon, alt };
  const pitch = typeof spot.pitch === "number" ? spot.pitch : NaN;
  if (Number.isFinite(pitch) && pitch >= 0 && pitch <= 80) out.pitch = pitch;
  const hdg = typeof spot.hdg === "number" ? spot.hdg : NaN;
  if (Number.isFinite(hdg)) out.hdg = hdg;
  if (typeof spot.layer === "string" && isLayerId(spot.layer)) {
    out.layer = spot.layer;
  }
  if (spot.todayEarth === true) out.todayEarth = true;
  if (spot.photoBase === true) out.photoBase = true;
  const month = parseMonth(spot.month);
  if (month) out.month = month;
  return out;
}

/**
 * Read a stored list. Broken JSON, a wrong shape, or mixed junk drops
 * the bad rows and keeps every spot that still looks like a view.
 */
export function parseSavedSpots(raw: unknown): SavedSpot[] {
  if (typeof raw !== "string" || raw === "") return [];
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return [];
  }
  const list = Array.isArray(json)
    ? json
    : typeof json === "object" &&
        json !== null &&
        Array.isArray((json as { spots?: unknown }).spots)
      ? (json as { spots: unknown[] }).spots
      : null;
  if (!list) return [];
  const spots: SavedSpot[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    const spot = parseSpot(item);
    if (!spot || seen.has(spot.id)) continue;
    seen.add(spot.id);
    spots.push(spot);
    if (spots.length >= SAVED_SPOTS_LIMIT) break;
  }
  return spots;
}

export function serializeSavedSpots(spots: readonly SavedSpot[]): string {
  return JSON.stringify({ v: 1, spots });
}

export function loadSavedSpots(storage: SpotStorage): SavedSpot[] {
  try {
    return parseSavedSpots(storage.getItem(SAVED_SPOTS_KEY));
  } catch {
    return [];
  }
}

export function writeSavedSpots(
  storage: SpotStorage,
  spots: readonly SavedSpot[]
): void {
  try {
    storage.setItem(SAVED_SPOTS_KEY, serializeSavedSpots(spots));
  } catch {
    // The caller already holds the list in memory.
  }
}

export function newSpotId(now = Date.now()): string {
  return `spot-${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function makeSavedSpot(
  draft: SavedSpotDraft,
  now = Date.now(),
  id = newSpotId(now)
): SavedSpot | null {
  return parseSpot({ ...draft, id, savedAt: now });
}

export function saveSpot(
  spots: readonly SavedSpot[],
  draft: SavedSpotDraft,
  now = Date.now()
): SavedSpot[] {
  const spot = makeSavedSpot(draft, now);
  if (!spot) return [...spots];
  return [spot, ...spots.filter((item) => item.id !== spot.id)].slice(
    0,
    SAVED_SPOTS_LIMIT
  );
}

export function renameSpot(
  spots: readonly SavedSpot[],
  id: string,
  label: string
): SavedSpot[] {
  const next = cleanLabel(label);
  if (!next) return [...spots];
  return spots.map((spot) =>
    spot.id === id ? { ...spot, label: next } : spot
  );
}

export function deleteSpot(
  spots: readonly SavedSpot[],
  id: string
): SavedSpot[] {
  return spots.filter((spot) => spot.id !== id);
}

export function layerTag(spot: SavedSpotView): string {
  if (spot.todayEarth) return "Today's Earth";
  if (spot.photoBase) return "Satellite photo";
  if (spot.layer && isLayerId(spot.layer)) return PLAIN_LAYER_NAMES[spot.layer];
  return "Earth view";
}

export function formatSavedDate(savedAt: number): string {
  const date = new Date(savedAt);
  if (Number.isNaN(date.getTime())) return "Saved";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** Date of the saved view, not the day the visitor pressed Save. */
export function formatSpotWhen(
  spot: SavedSpotView & { savedAt?: number }
): string {
  if (spot.photoBase || spot.todayEarth) {
    if (typeof spot.savedAt === "number") return formatSavedDate(spot.savedAt);
    return "Saved";
  }
  const month = spot.month;
  if (month && spot.layer && LAYERS[spot.layer]?.cadence === "annual") {
    return String(month.year);
  }
  if (month) {
    const date = new Date(
      month.year,
      month.month - 1,
      month.day && month.day >= 1 ? month.day : 1
    );
    if (month.day) {
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    }
    return date.toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
    });
  }
  if (typeof spot.savedAt === "number") return formatSavedDate(spot.savedAt);
  return "Saved";
}

/** Whole-globe cameras sit far enough out that the view is Earth. */
export function spotIsWholeGlobe(alt: number): boolean {
  return Number.isFinite(alt) && alt >= 1.2;
}

export function viewStateForSpot(spot: SavedSpotView): ViewState {
  const state: ViewState = {
    camera: {
      lat: spot.lat,
      lon: spot.lon,
      alt: spot.alt,
      ...(spot.pitch !== undefined && spot.pitch >= 0.05
        ? { pitch: spot.pitch }
        : {}),
      ...(spot.hdg !== undefined && Math.abs(spot.hdg) >= 0.05
        ? { hdg: spot.hdg }
        : {}),
    },
  };
  if (spot.layer && !spot.todayEarth) state.layer = spot.layer;
  if (spot.month) state.month = spot.month;
  return state;
}

/** A shareable URL that opens the saved camera, layer, and month. */
export function shareLinkForSpot(spot: SavedSpotView, baseUrl: string): string {
  const hash = encodeViewState(viewStateForSpot(spot));
  const trimmed = baseUrl.replace(/#.*$/, "");
  return hash ? `${trimmed}#${hash}` : trimmed;
}

function usablePlaceName(value: string | null | undefined): string | null {
  const name = cleanLabel(value ?? "");
  if (!name) return null;
  if (name === "Open ocean") return null;
  return name.replaceAll("United States of America", "United States");
}

/** Everyday title: place or region when known, then the plain layer name. */
export function defaultSpotLabel(input: {
  placeName?: string | null;
  closePlace?: string | null;
  regionName?: string | null;
  layerName?: string | null;
  wholeGlobe?: boolean;
}): string {
  const layer = cleanLabel(input.layerName ?? "");
  if (input.wholeGlobe) {
    if (layer) return `Earth · ${layer}`;
    return "Earth";
  }
  const place =
    usablePlaceName(input.placeName) ??
    usablePlaceName(input.closePlace) ??
    usablePlaceName(input.regionName);
  if (place && layer) return `${place} · ${layer}`;
  if (place) return place;
  if (layer) return `Current view · ${layer}`;
  return "Current view";
}
