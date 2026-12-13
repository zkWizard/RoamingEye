/**
 * OpenStreetMap / OpenMapTiles building height hints (render_height, levels).
 * Pure parsing for unit tests.
 */

export function parseBuildingHeight(
  props: Record<string, unknown> | null | undefined
): number {
  if (!props) return 12;
  const render = toPosNumber(props.render_height);
  if (render != null) return clampHeight(render);
  const height = toPosNumber(props.height);
  if (height != null) return clampHeight(height);
  const levels =
    toPosNumber(props.num_floors) ?? toPosNumber(props["building:levels"]);
  if (levels != null) return clampHeight(levels * 3.2);
  return 12;
}

/**
 * True when the feature named a height or a floor count.
 * The 12 m fallback is not a measurement.
 */
export function buildingHeightKnown(
  props: Record<string, unknown> | null | undefined
): boolean {
  if (!props) return false;
  return (
    toPosNumber(props.render_height) != null ||
    toPosNumber(props.height) != null ||
    toPosNumber(props.num_floors) != null ||
    toPosNumber(props["building:levels"]) != null
  );
}

/**
 * OpenMapTiles sets this on an outline that must stay flat: a courtyard
 * palace, or a footprint that would cover the building parts. Extruding it
 * paints one dark roof over the garden.
 */
export function buildingHiddenIn3d(
  props: Record<string, unknown> | null | undefined
): boolean {
  if (!props) return false;
  const flag = props.hide_3d;
  return flag === true || flag === 1 || flag === "true" || flag === "1";
}

export function parseBuildingMinHeight(
  props: Record<string, unknown> | null | undefined
): number {
  if (!props) return 0;
  const render = toPosNumber(props.render_min_height);
  if (render != null) return Math.max(0, render);
  const min = toPosNumber(props.min_height);
  if (min != null) return Math.max(0, min);
  return 0;
}

export function placeLabelName(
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
    const v = props[key];
    if (typeof v === "string" && v.trim().length > 0) return v.trim();
  }
  return null;
}

function toPosNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return value;
  }
  if (typeof value === "string" && value.trim().length > 0) {
    const n = Number(value);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return null;
}

function clampHeight(metres: number): number {
  return Math.min(420, Math.max(2, metres));
}

/**
 * Classes that are a lid or a shed, not a street wall. An unmeasured one
 * stays on the photo. A measured height still stands.
 */
const UNMEASURED_SKIP_CLASS = new Set([
  "roof",
  "hut",
  "garage",
  "shed",
  "carport",
  "canopy",
]);

export function unmeasuredClassStands(className: unknown): boolean {
  if (typeof className !== "string") return true;
  const name = className.trim().toLowerCase();
  if (!name) return true;
  return !UNMEASURED_SKIP_CLASS.has(name);
}

/** Below this, an unmeasured footprint is a shed and stays flat. */
export const IMPLIED_MIN_AREA_M2 = 80;
/**
 * Above this, an unmeasured outline is a garden, a yard, or a palace
 * ground. It stays open. A measured building of this size still stands.
 */
export const IMPLIED_MAX_AREA_M2 = 8000;

function hash01(seed: number): number {
  const x =
    Math.sin((Number.isFinite(seed) ? seed : 0) * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Height for a footprint that named neither metres nor floors.
 * A street block lands on a Haussmann row (about 16 to 20 m). A small
 * house stays two or three floors. Nothing here invents a tower, and a
 * garden-sized outline returns null so the photo stays open.
 * `seed` only shifts neighbours, so a row is not one slab.
 */
export function impliedBlockHeight(
  areaM2: number,
  seed: number
): number | null {
  if (!Number.isFinite(areaM2)) return null;
  if (areaM2 < IMPLIED_MIN_AREA_M2 || areaM2 > IMPLIED_MAX_AREA_M2) {
    return null;
  }
  const unit = hash01(seed);
  let floors: number;
  if (areaM2 < 180) floors = unit < 0.55 ? 3 : 4;
  else if (areaM2 < 700) floors = unit < 0.45 ? 5 : 6;
  else if (areaM2 < 2000) floors = 5 + Math.floor(unit * 3);
  else floors = 4 + Math.floor(unit * 2);
  const wobble = (unit - 0.5) * 1.4;
  const metres = floors * 3.2 + wobble;
  return Math.round(clampHeight(metres) * 10) / 10;
}

/**
 * The city frame is a couple of kilometres across, so a true 20 m wall
 * is only a lip and the block reads as a flat photo. Short rows grow
 * enough to show a wall and a roof. A tower at 100 m or more stays on
 * the height the data named.
 */
export function presentHeight(metres: number): number {
  if (!(metres > 0) || !Number.isFinite(metres)) return 0;
  const h = Math.min(420, metres);
  if (h >= 100) return Math.round(h * 10) / 10;
  const t = h / 100;
  const gain = 2.1 - 1.1 * t;
  return Math.round(Math.min(420, h * gain) * 10) / 10;
}

/**
 * Metres to extrude. A measured height is kept, including a large
 * footprint, then {@link presentHeight} gives a short row enough wall
 * to read. An unmeasured one uses {@link impliedBlockHeight}, or 0
 * when that outline should stay on the photo.
 */
export function standingMetres(
  measured: number,
  known: boolean,
  areaM2: number,
  seed: number
): number {
  return standingTop(measured, known, areaM2, seed, 0);
}

/**
 * A footprint this wide, or wider, keeps the height the data named.
 * That covers a real tower in Tokyo or New York. Anything narrower is
 * a spire, a statue, or a bad tag, and those are capped.
 */
export const SLENDER_ACROSS_M = 14;

/**
 * Shorten a wall that is far taller than the ground it stands on.
 * A wide tower is left alone. A short span is not grown.
 */
export function limitSlenderHeight(metres: number, acrossM: number): number {
  if (!(metres > 0) || !Number.isFinite(metres)) return 0;
  if (!Number.isFinite(acrossM) || acrossM >= SLENDER_ACROSS_M) return metres;
  const limit = Math.max(16, acrossM * 2.8);
  return Math.min(metres, Math.round(limit * 10) / 10);
}

/** A part this far off the ground can be a bridge deck or a penthouse slab. */
export const DECK_BASE_M = 4;
/** Taller than this, a raised part is a shaft and keeps its height. */
export const DECK_SPAN_MAX_M = 16;
/** How thick a deck is drawn, instead of a tall floating wall. */
export const DECK_THICK_M = 3.4;

/**
 * Thin a raised slab down to a deck. A part that starts on the ground
 * is unchanged. A tall shaft on a podium stays tall.
 */
export function presentDeckSpan(spanM: number, minHeightM: number): number {
  if (!(spanM > 0) || !Number.isFinite(spanM)) return 0;
  if (!Number.isFinite(minHeightM) || minHeightM < DECK_BASE_M) return spanM;
  if (spanM > DECK_SPAN_MAX_M) return spanM;
  if (spanM <= DECK_THICK_M) return spanM;
  return DECK_THICK_M;
}

/**
 * A measured part at least this tall is already a wall you can see.
 * The short-row boost is not applied, so a 40 m wing is not stretched
 * into a needle. Shorter rows still grow. A tower at 100 m or more is
 * unchanged either way.
 */
const ROW_BOOST_MAX_M = 28;

/**
 * Top of the wall in metres. A part that starts above the ground keeps
 * the height the data named, so a thin band is not stretched into a
 * needle when the base is later subtracted. A short block on the ground
 * still uses {@link presentHeight} so the row can be read.
 */
export function standingTop(
  measured: number,
  known: boolean,
  areaM2: number,
  seed: number,
  minHeight = 0
): number {
  const min =
    known && Number.isFinite(minHeight) && minHeight > 0 ? minHeight : 0;
  const raw =
    known && Number.isFinite(measured) && measured > 0
      ? measured
      : (impliedBlockHeight(areaM2, seed) ?? 0);
  if (!(raw > 0)) return 0;
  const measuredTop = Math.round(Math.min(420, raw) * 10) / 10;
  if (min > 0) return measuredTop;
  if (measuredTop >= ROW_BOOST_MAX_M) return measuredTop;
  return presentHeight(raw);
}
