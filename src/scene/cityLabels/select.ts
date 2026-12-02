/**
 * Which OpenFreeMap features become city-zoom labels, and how they fade.
 * Pure: no DOM and no three.js. The layer projects and collides the result.
 */

import { mvtToLatLon } from "../osmBuildings/tileCoords";

export type LabelKind = "neighbourhood" | "road" | "park" | "water";

export interface LonLat {
  lat: number;
  lon: number;
}

export interface MapLabel {
  /** Stable across tiles so the same name keeps one screen label. */
  id: string;
  name: string;
  kind: LabelKind;
  /** Lower is placed first inside its kind. */
  priority: number;
  /** Coarser than this (larger metres per pixel), the feature stays off. */
  maxMpp: number;
  samples: LonLat[];
}

export interface TileFeature {
  layer: string;
  /** 1 point, 2 line, 3 polygon. OpenMapTiles / MVT. */
  type: number;
  properties: Record<string, unknown>;
  geometry: { x: number; y: number }[][];
}

const NEIGHBOURHOOD = new Set(["suburb", "quarter", "neighbourhood"]);
const LOCAL_PLACE = new Set(["city", "town"]);
const ROAD = new Set(["motorway", "trunk", "primary", "secondary"]);
const WATER_CLASS = new Set(["bay", "lake", "river", "reservoir"]);

const SKIP_WATER = /\b(fountain|waterfall|pool|pond|terrace|rockery|basin)\b/i;
const SKIP_PARK =
  /\b(playground|corridor|steps|community garden)\b|^pier\s+\d+/i;
const SKIP_ROAD = /\b(ramp|entrance|closed|underpass)\b|^pier\s+\d+/i;

const KIND_ORDER: readonly LabelKind[] = [
  "water",
  "neighbourhood",
  "park",
  "road",
];

const CAP: Record<LabelKind, number> = {
  water: 6,
  neighbourhood: 10,
  park: 5,
  road: 4,
};

const CAP_COMPACT: Record<LabelKind, number> = {
  water: 4,
  neighbourhood: 6,
  park: 3,
  road: 3,
};

interface ZoomWindow {
  far: number;
  full: number;
  near: number;
  gone: number;
}

/** Metres per pixel. Larger is farther away. */
const WINDOWS: Record<LabelKind, ZoomWindow> = {
  neighbourhood: { far: 170, full: 70, near: 0.18, gone: 0.08 },
  road: { far: 40, full: 12, near: 0.16, gone: 0.07 },
  park: { far: 55, full: 16, near: 0.16, gone: 0.07 },
  water: { far: 260, full: 90, near: 0.2, gone: 0.08 },
};

const BOX = {
  neighbourhood: { desktop: 13, compact: 11, em: 0.72, track: 0.08 },
  road: { desktop: 12, compact: 10, em: 0.62, track: 0.04 },
  park: { desktop: 12, compact: 10, em: 0.6, track: 0.02 },
  water: { desktop: 13, compact: 11, em: 0.74, track: 0.11 },
} as const;

export function labelTileZoom(metresPerPixel: number): number {
  if (!(metresPerPixel > 0)) return 14;
  if (metresPerPixel >= 90) return 12;
  if (metresPerPixel >= 28) return 13;
  return 14;
}

export function kindOpacity(kind: LabelKind, metresPerPixel: number): number {
  if (!(metresPerPixel > 0)) return 0;
  const w = WINDOWS[kind];
  if (metresPerPixel >= w.far || metresPerPixel <= w.gone) return 0;
  if (metresPerPixel <= w.full && metresPerPixel >= w.near) return 1;
  if (metresPerPixel > w.full)
    return (w.far - metresPerPixel) / (w.far - w.full);
  return (metresPerPixel - w.gone) / (w.near - w.gone);
}

/** Screen-pixel box used for collision. Matches the CSS sizes.
 *  Roads claim a taller lane so parallel downtown streets knock each other
 *  out and only a handful remain. */
export function labelBoxSize(
  name: string,
  kind: LabelKind,
  compact: boolean
): { w: number; h: number } {
  const spec = BOX[kind];
  const px = compact ? spec.compact : spec.desktop;
  const w = Math.ceil(name.length * px * (spec.em + spec.track)) + 8;
  const h = Math.ceil(px * (kind === "road" ? 3.4 : 1.6));
  return { w, h };
}

/** Pixels to shift a label up so it clears rooftops while the view is tilted. */
export function labelLiftPx(kind: LabelKind, pitchDeg: number): number {
  const pitch = Math.max(0, pitchDeg);
  if (kind === "water") return Math.round(2 + pitch * 0.06);
  if (kind === "road") return Math.round(14 + pitch * 0.42);
  return Math.round(12 + pitch * 0.32);
}

export function labelName(
  props: Record<string, unknown> | null | undefined
): string | null {
  if (!props) return null;
  for (const key of [
    "name_en",
    "name:en",
    "name",
    "name_latin",
    "name:latin",
  ]) {
    const value = props[key];
    if (typeof value !== "string") continue;
    const name = value.replace(/\s+/g, " ").trim();
    if (name.length === 0 || name.length > 42) continue;
    if (/^\d+$/.test(name)) continue;
    return name;
  }
  return null;
}

export function labelsFromFeatures(
  features: readonly TileFeature[],
  tileX: number,
  tileY: number,
  zoom: number
): MapLabel[] {
  const out: MapLabel[] = [];
  for (const feature of features) {
    const label = labelFromFeature(feature, tileX, tileY, zoom);
    if (label) out.push(label);
  }
  return out;
}

export function dedupeLabels(
  labels: readonly MapLabel[],
  view: LonLat
): MapLabel[] {
  const best = new Map<string, MapLabel>();
  for (const label of labels) {
    const prev = best.get(label.id);
    if (!prev || closer(label, prev, view)) best.set(label.id, label);
  }
  return [...best.values()];
}

/**
 * Round-robin by kind so one class cannot fill the screen.
 * `score` is lower-is-better (screen distance, or priority when omitted).
 * The cap is applied after that sort, so an off-screen highway does not
 * take the slot of a road in the middle of the view.
 */
export function orderForCollision(
  labels: readonly MapLabel[],
  compact: boolean,
  score: (label: MapLabel) => number = (label) => label.priority
): MapLabel[] {
  const caps = compact ? CAP_COMPACT : CAP;
  const groups = new Map<LabelKind, MapLabel[]>();
  for (const kind of KIND_ORDER) groups.set(kind, []);
  for (const label of labels) groups.get(label.kind)?.push(label);
  for (const [kind, list] of groups) {
    list.sort(
      (a, b) =>
        score(a) - score(b) ||
        a.priority - b.priority ||
        a.name.localeCompare(b.name)
    );
    groups.set(kind, list.slice(0, caps[kind]));
  }
  const out: MapLabel[] = [];
  let index = 0;
  let added = true;
  while (added) {
    added = false;
    for (const kind of KIND_ORDER) {
      const next = groups.get(kind)?.[index];
      if (!next) continue;
      out.push(next);
      added = true;
    }
    index += 1;
  }
  return out;
}

function labelFromFeature(
  feature: TileFeature,
  tileX: number,
  tileY: number,
  zoom: number
): MapLabel | null {
  const props = feature.properties;
  const cls = typeof props.class === "string" ? props.class : "";
  const name = labelName(props);
  if (!name) return null;
  const rank = finiteRank(props.rank);
  const picked = classify(feature.layer, cls, feature.type, name, rank);
  if (!picked) return null;
  const samples = samplesOf(feature, tileX, tileY, zoom);
  if (samples.length === 0) return null;
  return {
    id: `${picked.kind}:${normalize(name)}`,
    name,
    kind: picked.kind,
    priority: picked.priority,
    maxMpp: picked.maxMpp,
    samples,
  };
}

function classify(
  layer: string,
  cls: string,
  type: number,
  name: string,
  rank: number
): { kind: LabelKind; priority: number; maxMpp: number } | null {
  if (layer === "place" && NEIGHBOURHOOD.has(cls)) {
    return {
      kind: "neighbourhood",
      priority: rank,
      maxMpp: rank > 18 ? 22 : Number.POSITIVE_INFINITY,
    };
  }
  if (layer === "place" && LOCAL_PLACE.has(cls) && rank >= 10 && rank <= 16) {
    return { kind: "neighbourhood", priority: rank, maxMpp: 80 };
  }
  if (layer === "transportation_name" && ROAD.has(cls)) {
    if (SKIP_ROAD.test(name)) return null;
    const priority =
      cls === "motorway" ? 2 : cls === "trunk" ? 3 : cls === "primary" ? 4 : 7;
    return {
      kind: "road",
      priority,
      maxMpp: cls === "secondary" ? 18 : Number.POSITIVE_INFINITY,
    };
  }
  if (layer === "poi" && cls === "park") {
    if (rank > 10 || SKIP_PARK.test(name)) return null;
    return { kind: "park", priority: rank, maxMpp: Number.POSITIVE_INFINITY };
  }
  if (layer === "water_name" && WATER_CLASS.has(cls)) {
    if (SKIP_WATER.test(name)) return null;
    // Point bays are coves. The named bay (San Francisco Bay) is a line.
    if (cls === "bay" && type !== 2) return null;
    const priority =
      cls === "bay" && type === 2
        ? 1
        : cls === "river"
          ? 2
          : cls === "bay"
            ? 3
            : 5;
    return { kind: "water", priority, maxMpp: Number.POSITIVE_INFINITY };
  }
  if (layer === "waterway" && cls === "river" && type === 2) {
    return { kind: "water", priority: 2, maxMpp: Number.POSITIVE_INFINITY };
  }
  return null;
}

function samplesOf(
  feature: TileFeature,
  tileX: number,
  tileY: number,
  zoom: number
): LonLat[] {
  const ring = feature.geometry[0];
  if (!ring || ring.length === 0) return [];
  const toLl = (pt: { x: number; y: number }): LonLat =>
    mvtToLatLon(pt.x, pt.y, tileX, tileY, zoom);
  if (feature.type === 1) return [toLl(ring[0])];
  if (feature.type === 3) {
    let lat = 0;
    let lon = 0;
    for (const pt of ring) {
      const ll = toLl(pt);
      lat += ll.lat;
      lon += ll.lon;
    }
    return [{ lat: lat / ring.length, lon: lon / ring.length }];
  }
  const step = Math.max(1, Math.ceil((ring.length - 1) / 15));
  const out: LonLat[] = [];
  for (let i = 0; i < ring.length; i += step) out.push(toLl(ring[i]));
  const last = ring[ring.length - 1];
  if (last) out.push(toLl(last));
  return out;
}

function finiteRank(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 12;
}

function normalize(name: string): string {
  return name.toLowerCase().replace(/\s+/g, " ").trim();
}

function anchor(label: MapLabel): LonLat {
  return (
    label.samples[Math.floor(label.samples.length / 2)] ?? label.samples[0]
  );
}

function closer(a: MapLabel, b: MapLabel, view: LonLat): boolean {
  return dist2(anchor(a), view) < dist2(anchor(b), view);
}

function dist2(a: LonLat, b: LonLat): number {
  const dLat = a.lat - b.lat;
  const dLon = a.lon - b.lon;
  return dLat * dLat + dLon * dLon;
}
