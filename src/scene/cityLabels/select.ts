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
  /** Path length for a waterway, used to keep small streams behind rivers. */
  spanM?: number;
}

/** How large a neighbourhood name is drawn. Major districts lead. */
export type LabelScale = "major" | "local" | "small";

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

const SKIP_WATER =
  /\b(fountain|fontaine|fuente|fontana|brunnen|waterfall|pool|pond|terrace|rockery|basin|bassin)\b/i;

/** Short waterway bits stay off until the camera is close. Metres. */
const SHORT_WATER_M = 1200;
const SHORT_WATER_MPP = 40;
const SKIP_PARK =
  /\b(playground|corridor|steps|community garden)\b|^pier\s+\d+/i;
const SKIP_ROAD = /\b(ramp|entrance|closed|underpass)\b|^pier\s+\d+/i;

const KIND_ORDER: readonly LabelKind[] = [
  "water",
  "neighbourhood",
  "park",
  "road",
];

/** Per-kind cap before the screen limit. Neighbourhoods use a scale quota. */
const CAP: Record<Exclude<LabelKind, "neighbourhood">, number> = {
  water: 2,
  park: 1,
  road: 2,
};

const CAP_COMPACT: Record<Exclude<LabelKind, "neighbourhood">, number> = {
  water: 1,
  park: 1,
  road: 1,
};

/** Names on screen at once. A dozen capitals crowds the photograph. */
const LIMIT = { desktop: 7, compact: 4 } as const;
const GAP = { desktop: 20, compact: 14 } as const;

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

/** Pixel size by importance. CSS in cityLabels.css uses the same numbers. */
const PLACE_PX: Record<LabelScale, { desktop: number; compact: number }> = {
  major: { desktop: 16, compact: 14 },
  local: { desktop: 13, compact: 12 },
  small: { desktop: 11, compact: 11 },
};

const KIND_PX = {
  road: { desktop: 12, compact: 11 },
  park: { desktop: 12, compact: 11 },
  water: { desktop: 14, compact: 12 },
} as const;

const METRICS = {
  neighbourhood: { em: 0.6, track: 0.012, line: 1.55 },
  road: { em: 0.58, track: 0.02, line: 3.2 },
  park: { em: 0.58, track: 0.02, line: 1.55 },
  water: { em: 0.62, track: 0.03, line: 1.6 },
} as const;

const SMALL_WORD =
  /^(?:de|la|le|les|du|des|of|the|and|et|del|da|di|y|sur|au|aux)$/i;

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

/** How many labels may share the picture, and the gap between their boxes. */
export function labelLimit(compact: boolean): number {
  return compact ? LIMIT.compact : LIMIT.desktop;
}

export function labelGap(compact: boolean): number {
  return compact ? GAP.compact : GAP.desktop;
}

/**
 * Major districts (suburb, borough, a local city) draw larger than a
 * quarter, which draws larger than a small neighbourhood. Priority is
 * banded the same way: 0-18 major, 20-38 local, 40-58 small.
 */
export function labelScale(kind: LabelKind, priority: number): LabelScale {
  if (kind !== "neighbourhood") return "local";
  if (priority < 20) return "major";
  if (priority < 40) return "local";
  return "small";
}

/**
 * A name that arrives in capitals ("SENTIER") becomes mixed case.
 * "SoHo" and "Le Marais" already have a lowercase letter, so they stay.
 */
export function presentName(name: string): string {
  if (!isShouting(name)) return name;
  const titled = name
    .toLowerCase()
    .replace(
      /(^|[^\p{L}\p{N}])(\p{L})/gu,
      (_match, sep: string, ch: string) => {
        return sep + ch.toUpperCase();
      }
    );
  return titled.replace(
    /([ -])(\p{L}+)(?=[ -]|$)/gu,
    (word, sep: string, bare: string) => {
      return SMALL_WORD.test(bare) ? sep + bare.toLowerCase() : word;
    }
  );
}

/** Screen-pixel box used for collision. Matches the CSS sizes.
 *  Roads claim a taller lane so parallel downtown streets knock each other
 *  out and only a handful remain. A major district claims a larger box
 *  than a small neighbourhood. */
export function labelBoxSize(
  name: string,
  kind: LabelKind,
  compact: boolean,
  scale: LabelScale = "local"
): { w: number; h: number } {
  const spec = METRICS[kind];
  const px =
    kind === "neighbourhood"
      ? compact
        ? PLACE_PX[scale].compact
        : PLACE_PX[scale].desktop
      : compact
        ? KIND_PX[kind].compact
        : KIND_PX[kind].desktop;
  const w = Math.ceil(name.length * px * (spec.em + spec.track)) + 10;
  const h = Math.ceil(px * spec.line);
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
    const name = presentName(value.replace(/\s+/g, " ").trim());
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
  return rankWaterways(out);
}

export function dedupeLabels(
  labels: readonly MapLabel[],
  view: LonLat
): MapLabel[] {
  const best = new Map<string, MapLabel>();
  for (const label of labels) {
    const prev = best.get(label.id);
    if (!prev || betterLabel(label, prev, view)) best.set(label.id, label);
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
  const groups = new Map<LabelKind, MapLabel[]>();
  for (const kind of KIND_ORDER) groups.set(kind, []);
  for (const label of labels) groups.get(label.kind)?.push(label);
  const caps = compact ? CAP_COMPACT : CAP;
  for (const [kind, list] of groups) {
    list.sort(
      (a, b) =>
        score(a) - score(b) ||
        a.priority - b.priority ||
        a.name.localeCompare(b.name)
    );
    groups.set(
      kind,
      kind === "neighbourhood"
        ? capPlaces(list, compact)
        : list.slice(0, caps[kind])
    );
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
  const spanM = feature.layer === "waterway" ? pathLengthM(samples) : undefined;
  return {
    id: `${picked.kind}:${normalize(name)}`,
    name,
    kind: picked.kind,
    priority: picked.priority,
    maxMpp: picked.maxMpp,
    samples,
    spanM,
  };
}

/**
 * A river is split across tiles, so rank by the length of every piece that
 * shares the name. Short streams stay off until the view is close, and they
 * sort behind a long river such as the Seine.
 */
export function rankWaterways(labels: readonly MapLabel[]): MapLabel[] {
  const span = new Map<string, number>();
  for (const label of labels) {
    if (label.spanM == null) continue;
    span.set(label.id, (span.get(label.id) ?? 0) + label.spanM);
  }
  if (span.size === 0) return [...labels];
  return labels.map((label) => {
    if (label.spanM == null) return label;
    const total = span.get(label.id) ?? label.spanM;
    if (total >= SHORT_WATER_M) {
      return { ...label, spanM: total, priority: Math.min(label.priority, 2) };
    }
    return {
      ...label,
      spanM: total,
      priority: Math.max(label.priority, 8),
      maxMpp: Math.min(label.maxMpp, SHORT_WATER_MPP),
    };
  });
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
      priority: placePriority(cls, rank),
      maxMpp: rank > 18 ? 22 : Number.POSITIVE_INFINITY,
    };
  }
  if (layer === "place" && LOCAL_PLACE.has(cls) && rank >= 10 && rank <= 16) {
    return {
      kind: "neighbourhood",
      priority: placePriority(cls, rank),
      maxMpp: 80,
    };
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
    if (SKIP_WATER.test(name)) return null;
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

/** Suburb and borough lead. A quarter sits in the middle. A neighbourhood is small. */
function placePriority(cls: string, rank: number): number {
  const clamped = Math.min(18, Math.max(0, rank));
  if (
    cls === "suburb" ||
    cls === "borough" ||
    cls === "city" ||
    cls === "town"
  ) {
    return clamped;
  }
  if (cls === "quarter") return 20 + clamped;
  return 40 + clamped;
}

/**
 * Desktop keeps three major districts and two smaller names. Spare slots
 * fall through, so a city with only arrondissements still shows a handful.
 * A phone keeps fewer of each.
 */
function capPlaces(list: readonly MapLabel[], compact: boolean): MapLabel[] {
  const majorCap = compact ? 2 : 3;
  const otherCap = compact ? 1 : 2;
  const total = compact ? 3 : 5;
  const majors: MapLabel[] = [];
  const others: MapLabel[] = [];
  for (const label of list) {
    if (labelScale(label.kind, label.priority) === "major") majors.push(label);
    else others.push(label);
  }
  const pickedMajors = majors.slice(
    0,
    majorCap + Math.max(0, otherCap - others.length)
  );
  const pickedOthers = others.slice(
    0,
    otherCap + Math.max(0, majorCap - majors.length)
  );
  const out: MapLabel[] = [];
  let majorIndex = 0;
  let otherIndex = 0;
  while (
    out.length < total &&
    (majorIndex < pickedMajors.length || otherIndex < pickedOthers.length)
  ) {
    const major = pickedMajors[majorIndex];
    if (major) {
      out.push(major);
      majorIndex += 1;
    }
    const other = pickedOthers[otherIndex];
    if (other && out.length < total) {
      out.push(other);
      otherIndex += 1;
    }
  }
  return out;
}

function isShouting(name: string): boolean {
  let letters = 0;
  for (const ch of name) {
    if (ch.toLowerCase() === ch.toUpperCase()) continue;
    letters += 1;
    if (ch === ch.toLowerCase()) return false;
  }
  return letters >= 4;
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

function betterLabel(a: MapLabel, b: MapLabel, view: LonLat): boolean {
  const aSpan = a.spanM ?? 0;
  const bSpan = b.spanM ?? 0;
  if (a.kind === "water" && b.kind === "water" && aSpan !== bSpan) {
    return aSpan > bSpan;
  }
  return closer(a, b, view);
}

function pathLengthM(samples: readonly LonLat[]): number {
  let metres = 0;
  for (let i = 1; i < samples.length; i++) {
    metres += sampleDistanceM(samples[i - 1], samples[i]);
  }
  return metres;
}

function sampleDistanceM(a: LonLat, b: LonLat): number {
  const toRad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * toRad;
  const dLon = (b.lon - a.lon) * toRad;
  const lat1 = a.lat * toRad;
  const lat2 = b.lat * toRad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function dist2(a: LonLat, b: LonLat): number {
  const dLat = a.lat - b.lat;
  const dLon = a.lon - b.lon;
  return dLat * dLat + dLon * dLon;
}
