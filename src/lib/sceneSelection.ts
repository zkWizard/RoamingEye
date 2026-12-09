import {
  allocateBoundsPartWidths,
  gibsRegionUrl,
  splitBoundsAtAntimeridian,
  type Bounds,
} from "./imagery";
import { fetchBlob } from "./net";
import type { YearMonth } from "./timeline";

/**
 * Cloud-and-coverage-aware scene selection for the high-resolution study patch.
 *
 * HLS imagery is per-scene daily, so any given day may be cloudy or only
 * partially covered by a satellite swath. Rather than hand the user a black or
 * cloud-filled tile, we probe a few candidate acquisition dates with tiny
 * thumbnails, score each for usable coverage, and pick the clearest — falling
 * back from Sentinel-2 (HLS S30) to Landsat (HLS L30) when needed.
 */

export interface SceneLayer {
  id: string;
  wmsLayer: string;
  label: string;
}

export const SCENE_LAYERS: SceneLayer[] = [
  {
    id: "hls-s30",
    wmsLayer: "HLS_S30_Nadir_BRDF_Adjusted_Reflectance",
    label: "Sentinel-2 · HLS S30 · 30 m",
  },
  {
    id: "hls-l30",
    wmsLayer: "HLS_L30_Nadir_BRDF_Adjusted_Reflectance",
    label: "Landsat · HLS L30 · 30 m",
  },
];

/**
 * Candidate acquisition days to probe within a month. HLS revisit is ~2–3 days
 * but coverage on any given day is orbit-specific, so we sample ~every third day
 * across the month and let scoring pick the clearest actual pass.
 */
export function candidateDates(ym: YearMonth): string[] {
  const mm = String(ym.month).padStart(2, "0");
  // Keep candidate requests on real calendar days. In particular, asking GIBS
  // for February 29 in a non-leap year is not a missing HLS observation; it is
  // an invalid timestamp, and treating it as a failed scene distorts a bounded
  // probing budget.
  const daysInMonth = new Date(Date.UTC(ym.year, ym.month, 0)).getUTCDate();
  return [2, 5, 8, 11, 14, 17, 20, 23, 26, 29]
    .filter((day) => day <= daysInMonth)
    .map((day) => `${ym.year}-${mm}-${String(day).padStart(2, "0")}`);
}

/**
 * Fraction of pixels that carry usable signal — i.e. neither no-data (near
 * black) nor saturated cloud (near white). Pure, so it's unit-tested with
 * synthetic pixel buffers.
 */
export function coverageScore(pixels: Uint8ClampedArray): number {
  let useful = 0;
  let total = 0;
  for (let i = 0; i + 2 < pixels.length; i += 4) {
    const lum = (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;
    total++;
    if (lum > 12 && lum < 245) useful++;
  }
  return total ? useful / total : 0;
}

export interface BestScene {
  layer: SceneLayer;
  date: string;
  score: number;
}

/** Coverage score below which a scene is considered unusable. */
export const MIN_USABLE_SCORE = 0.04;
/** Coverage score above which we stop searching (good enough). */
const GOOD_ENOUGH_SCORE = 0.35;
/**
 * Cap simultaneous thumbnail requests so selecting a study scene does not
 * monopolize the browser connection pool or compete excessively with globe
 * imagery. This limits request pressure only; it does not change candidate
 * dates or coverage scoring.
 */
export const SCENE_PROBE_CONCURRENCY = 3;

/**
 * Run asynchronous work with a bounded number of in-flight operations while
 * retaining input order. Kept generic and pure in its scheduling so the
 * scene-selection network policy is directly testable.
 */
export async function mapWithConcurrency<T, R>(
  values: readonly T[],
  maxInFlight: number,
  mapper: (value: T, index: number) => Promise<R>
): Promise<R[]> {
  const limit = Math.max(1, Math.floor(maxInFlight) || 1);
  const results = new Array<R>(values.length);
  let nextIndex = 0;

  async function worker(): Promise<void> {
    while (nextIndex < values.length) {
      const index = nextIndex++;
      results[index] = await mapper(values[index], index);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(limit, values.length) }, () => worker())
  );
  return results;
}

/**
 * User-visible context for a selected HLS scene. The score is a rendered
 * thumbnail signal screen, not a cloud product, ground-resolution measure,
 * or fractional geographic coverage claim.
 */
export function formatSceneSelectionStatus(scene: BestScene): string {
  const score = Number.isFinite(scene.score)
    ? `${Math.round(Math.min(1, Math.max(0, scene.score)) * 100)}% usable thumbnail signal`
    : "usable thumbnail signal unavailable";
  return `${scene.layer.label} · ${scene.date} · ${score} (screening only)`;
}

const PLAIN_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
 * The line on the close-up chip. Names the satellite and the day, without
 * the thumbnail score. That score is a screening aid, not something a
 * visitor should read as cloud cover.
 */
export function plainSceneStatus(scene: BestScene): string {
  const satellite = scene.layer.id === "hls-l30" ? "Landsat" : "Sentinel-2";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(scene.date);
  const month = match ? PLAIN_MONTHS[Number(match[2]) - 1] : undefined;
  const when =
    match && month ? `${Number(match[3])} ${month} ${match[1]}` : scene.date;
  return `${satellite} photo, ${when}`;
}

/**
 * Score a whole (possibly antimeridian-crossing) box: each legal piece is
 * probed with its own thumbnail and the scores combine weighted by the
 * piece's share of the box — so a Fiji-sized region is judged on ALL of its
 * area, not on a slid approximation of it.
 */
async function probe(
  layer: SceneLayer,
  bounds: Bounds,
  date: string,
  signal?: AbortSignal
): Promise<number> {
  const parts = splitBoundsAtAntimeridian(bounds);
  const scores = await Promise.all(
    parts.map((part) => probePart(layer, part.bounds, date, signal))
  );
  return scores.reduce((sum, s, i) => sum + s * parts[i].fraction, 0);
}

async function probePart(
  layer: SceneLayer,
  bounds: Bounds,
  date: string,
  signal?: AbortSignal
): Promise<number> {
  try {
    const url = gibsRegionUrl(layer.wmsLayer, bounds, date, {
      width: 96,
      height: 96,
    });
    const blob = await fetchBlob(url, { retries: 0, timeoutMs: 8000, signal });
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return 0;
    }
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    return coverageScore(
      ctx.getImageData(0, 0, canvas.width, canvas.height).data
    );
  } catch {
    return 0;
  }
}

/**
 * Probe candidate dates/layers and return the clearest scene, or null if none
 * carry usable imagery for the month.
 */
export async function pickBestScene(
  bounds: Bounds,
  ym: YearMonth,
  signal?: AbortSignal
): Promise<BestScene | null> {
  const dates = candidateDates(ym);
  let best: BestScene | null = null;

  for (const layer of SCENE_LAYERS) {
    const scores = await mapWithConcurrency(
      dates,
      SCENE_PROBE_CONCURRENCY,
      (date) => probe(layer, bounds, date, signal)
    );
    for (let i = 0; i < dates.length; i++) {
      if (!best || scores[i] > best.score) {
        best = { layer, date: dates[i], score: scores[i] };
      }
    }
    if (best && best.score >= GOOD_ENOUGH_SCORE) break; // good enough
  }

  return best && best.score >= MIN_USABLE_SCORE ? best : null;
}

/**
 * A Sentinel-2 pass is a slanted swath, narrower than many drawn boxes.
 * One clear day therefore leaves the rest of the box black. The close-up
 * asks the other days of the month (and Landsat when Sentinel still leaves
 * a hole) and keeps the passes that add ground the earlier ones missed.
 */
export const SCENE_THUMB = 96;
/** Stop once the passes together cover this share of the box. */
export const SCENE_FILL_TARGET = 0.985;
/** A pass has to add at least this much new ground to be worth a download. */
export const SCENE_MIN_NEW = 0.005;
/** How many full photos to drape. Past this the rest is a gap note. */
export const SCENE_MAX_PASSES = 8;
/**
 * Share of the framed view that can still be empty before the close-up
 * says so. Smaller than this, the hole is a speck, not a missing swath.
 */
export const SCENE_HOLE_FRACTION = 0.02;
/** Empty edges at least this wide are cropped out of the view. */
const SCENE_CROP_EDGE = 0.92;
/**
 * HLS true-colour JPEGs paint unimaged ground black. Channel values through
 * 12 are that mask (a JPEG fringe reaches the low teens). Open water in the
 * same tiles stays above it. Bright cloud is a real pixel, not a hole.
 */
const SCENE_NODATA_MAX = 12;
/**
 * A pixel this dark, sitting in a dark neighbourhood, is the black cut
 * along a swath, not ground. Open water is kept by colour, not by brightness.
 */
const SCENE_CUT_MAX = 34;
/**
 * Bright haze and cloud. A darker photo of the same ground replaces these.
 * A pixel that is still this bright, and flat, counts as no clear picture.
 */
const SCENE_HAZE_MIN = 186;
/**
 * Stop probing once this share of the photographed pixels is ground, and
 * the sampled days of the month have been asked. Ocean stays empty, so the
 * stop is the land that was actually seen, not the whole box.
 */
const SCENE_CLEAR_WITHIN = 0.88;
/**
 * Landsat sees the ground on different days. Ask it when Sentinel still
 * leaves a hole a visitor would notice, or when the hole is cloud.
 */
const SCENE_LANDSAT_BELOW = SCENE_FILL_TARGET;

export interface DayCoverage {
  layer: SceneLayer;
  date: string;
  /** 1 where the thumbnail has a photo, including cloud. */
  mask: Uint8Array;
  /**
   * Luminance of a usable pixel, 1 to 255. 0 is empty or the black cut.
   * Lower is a clearer look at the same ground.
   */
  shade?: Uint8Array;
  /** Share of the thumbnail that is a photo. */
  cover: number;
  /** Share that is a photo and not bright cloud. Higher is a clearer day. */
  clear: number;
}

export interface ScenePass {
  layer: SceneLayer;
  date: string;
  clear: number;
}

export interface SceneFill {
  passes: ScenePass[];
  /** A tighter box when empty swath edges can leave the view. */
  frame: Bounds | null;
  /** True when the framed thumbnail still has a hole. */
  gap: boolean;
}

export function monthProbeOrder(ym: YearMonth): string[] {
  const daysInMonth = new Date(Date.UTC(ym.year, ym.month, 0)).getUTCDate();
  const mm = String(ym.month).padStart(2, "0");
  const all: string[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    all.push(`${ym.year}-${mm}-${String(day).padStart(2, "0")}`);
  }
  const grid = new Set(candidateDates(ym));
  return [
    ...all.filter((date) => grid.has(date)),
    ...all.filter((date) => !grid.has(date)),
  ];
}

function isSceneNoData(r: number, g: number, b: number): boolean {
  return (
    r <= SCENE_NODATA_MAX && g <= SCENE_NODATA_MAX && b <= SCENE_NODATA_MAX
  );
}

function sceneLum(r: number, g: number, b: number): number {
  return (r + g + b) / 3;
}

/** Dark blue water is a photo. The black cut is grey or green-black. */
function isSceneWater(r: number, g: number, b: number): boolean {
  return b > r + 8 && b + 6 >= g && sceneLum(r, g, b) < 80;
}

/**
 * Higher is a clearer pixel. Cloud sits near zero so any ground replaces
 * it. Empty and the black cut score zero.
 */
function sceneClarity(lum: number): number {
  if (lum <= SCENE_CUT_MAX) return 0;
  if (lum >= SCENE_HAZE_MIN) return (255 - lum) / 1000;
  return 1 + (SCENE_HAZE_MIN - lum) / SCENE_HAZE_MIN;
}

export interface SceneProbeStats {
  finished: number;
  gridSize: number;
  photo: number;
  clear: number;
  total: number;
}

/**
 * Enough of the photographed ground is clear, and either the box is full
 * or the month's sample days have been asked. A later day can still be in
 * flight. This only decides whether to ask for more.
 */
export function sceneProbeFilled(stats: SceneProbeStats): boolean {
  if (stats.total <= 0 || stats.photo <= 0) return false;
  if (stats.clear / stats.photo < SCENE_CLEAR_WITHIN) return false;
  if (stats.photo / stats.total >= SCENE_FILL_TARGET) return true;
  return stats.finished >= stats.gridSize;
}

/** Landsat is worth a look when Sentinel left a hole or left cloud. */
export function sceneNeedsLandsat(
  union: number,
  clearWithinPhoto: number
): boolean {
  if (union < SCENE_LANDSAT_BELOW) return true;
  if (clearWithinPhoto < SCENE_CLEAR_WITHIN) return true;
  return false;
}

/** 1 where a thumbnail pixel is imaged ground or cloud, not the black mask. */
export function maskFromPixels(pixels: Uint8ClampedArray): Uint8Array {
  const count = Math.floor(pixels.length / 4);
  const mask = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const o = i * 4;
    if (!isSceneNoData(pixels[o], pixels[o + 1], pixels[o + 2])) mask[i] = 1;
  }
  return mask;
}

/**
 * Greedy cover on luminance. Each pick is the day that most improves the
 * clearest pixel so far, so a cloudy twin of the same swath loses. A pass
 * that only adds a sliver is skipped. Days without a shade grid use the
 * older cover, which the unit tests still exercise.
 */
function selectClearMosaic(
  days: readonly DayCoverage[],
  maxPasses: number
): DayCoverage[] {
  const total = days[0]?.mask.length ?? 0;
  if (total === 0) return [];
  const pool = days.filter(
    (day) =>
      day.shade !== undefined &&
      day.shade.length === total &&
      day.mask.length === total &&
      day.cover >= MIN_USABLE_SCORE
  );
  const best = new Float32Array(total);
  const picked: DayCoverage[] = [];
  while (picked.length < maxPasses) {
    let choice: DayCoverage | null = null;
    let choiceGain = 0;
    let choiceAdded = 0;
    for (const day of pool) {
      if (picked.includes(day)) continue;
      const shade = day.shade;
      if (!shade) continue;
      let gain = 0;
      let added = 0;
      for (let i = 0; i < total; i++) {
        const next = sceneClarity(shade[i]);
        if (next > best[i]) gain += next - best[i];
        if (shade[i] > SCENE_CUT_MAX && best[i] === 0) added++;
      }
      const better =
        choice === null ||
        gain > choiceGain + 1e-4 ||
        (Math.abs(gain - choiceGain) <= 1e-4 &&
          (added > choiceAdded ||
            (added === choiceAdded && day.clear > choice.clear)));
      if (better) {
        choice = day;
        choiceGain = gain;
        choiceAdded = added;
      }
    }
    const gainShare = total > 0 ? choiceGain / total : 0;
    const addedShare = total > 0 ? choiceAdded / total : 0;
    if (!choice || (gainShare < 0.012 && addedShare < SCENE_MIN_NEW)) break;
    picked.push(choice);
    const shade = choice.shade;
    if (!shade) break;
    for (let i = 0; i < total; i++) {
      const next = sceneClarity(shade[i]);
      if (next > best[i]) best[i] = next;
    }
  }
  return picked;
}

/**
 * Greedy cover: each pick is the day that fills the most still-empty ground.
 * A clearer day wins a tie, so a cloudy twin of the same swath loses.
 */
export function selectMosaic(
  days: readonly DayCoverage[],
  maxPasses = SCENE_MAX_PASSES
): DayCoverage[] {
  if (days.some((day) => day.shade && day.shade.length > 0)) {
    return selectClearMosaic(days, maxPasses);
  }
  if (days.length === 0) return [];
  const total = days[0].mask.length;
  if (total === 0) return [];
  const covered = new Uint8Array(total);
  const picked: DayCoverage[] = [];
  const pool = days.filter(
    (day) => day.mask.length === total && day.cover >= MIN_USABLE_SCORE
  );
  while (picked.length < maxPasses) {
    let best: DayCoverage | null = null;
    let bestNew = 0;
    for (const day of pool) {
      if (picked.includes(day)) continue;
      let added = 0;
      for (let i = 0; i < total; i++) {
        if (day.mask[i] && covered[i] === 0) added++;
      }
      const clearer =
        best !== null &&
        added === bestNew &&
        added > 0 &&
        day.clear > best.clear;
      if (!best || added > bestNew || clearer) {
        best = day;
        bestNew = added;
      }
    }
    if (!best || bestNew / total < SCENE_MIN_NEW) break;
    picked.push(best);
    for (let i = 0; i < total; i++) {
      if (best.mask[i]) covered[i] = 1;
    }
    let fill = 0;
    for (let i = 0; i < total; i++) if (covered[i]) fill++;
    if (fill / total >= SCENE_FILL_TARGET) break;
  }
  return picked;
}

export interface FrameFit {
  frame: Bounds | null;
  gap: boolean;
}

/**
 * Axis-aligned extent of the photographed pixels. Row 0 is north, column 0
 * is west, matching a north-up GetMap. A diagonal swath still touches the
 * edges, so this only drops a margin the passes never reached.
 */
export function frameFromMask(
  mask: Uint8Array,
  width: number,
  height: number,
  bounds: Bounds
): FrameFit {
  const total = width * height;
  if (width < 1 || height < 1 || mask.length < total) {
    return { frame: null, gap: true };
  }
  let minC = width;
  let maxC = -1;
  let minR = height;
  let maxR = -1;
  let used = 0;
  for (let r = 0; r < height; r++) {
    const row = r * width;
    for (let c = 0; c < width; c++) {
      if (mask[row + c] === 0) continue;
      used++;
      if (c < minC) minC = c;
      if (c > maxC) maxC = c;
      if (r < minR) minR = r;
      if (r > maxR) maxR = r;
    }
  }
  if (used === 0) return { frame: null, gap: true };

  // No empty margin. A one-cell pad on a thumbnail is a strip of black
  // in the photo, which reads as a broken edge.
  const c0 = minC;
  const c1 = maxC;
  const r0 = minR;
  const r1 = maxR;
  let holes = 0;
  let cells = 0;
  for (let r = r0; r <= r1; r++) {
    const row = r * width;
    for (let c = c0; c <= c1; c++) {
      cells++;
      if (mask[row + c] === 0) holes++;
    }
  }
  const gap = cells > 0 && holes / cells > SCENE_HOLE_FRACTION;
  const widthFrac = (c1 - c0 + 1) / width;
  const heightFrac = (r1 - r0 + 1) / height;
  if (widthFrac >= SCENE_CROP_EDGE && heightFrac >= SCENE_CROP_EDGE) {
    return { frame: null, gap };
  }
  const lonSpan = bounds.east - bounds.west;
  const latSpan = bounds.north - bounds.south;
  return {
    frame: {
      west: bounds.west + (c0 / width) * lonSpan,
      east: bounds.west + ((c1 + 1) / width) * lonSpan,
      north: bounds.north - (r0 / height) * latSpan,
      south: bounds.north - ((r1 + 1) / height) * latSpan,
    },
    gap,
  };
}

export interface SceneLayerPixels {
  pixels: Uint8ClampedArray;
  clear: number;
}

/**
 * Drop the black cut and the dark tile seam. A thin line that is much
 * darker than the ground around it is the seam. A dark block is the cut.
 * Open water stays. The copy is empty wherever the pixel was dropped.
 */
function scrubScenePass(
  pixels: Uint8ClampedArray,
  width: number,
  height: number
): Uint8ClampedArray {
  const count = width * height;
  const out = new Uint8ClampedArray(pixels.length);
  const nodata = new Uint8Array(count);
  const lum = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const o = i * 4;
    const r = pixels[o];
    const g = pixels[o + 1];
    const b = pixels[o + 2];
    if (isSceneNoData(r, g, b)) {
      nodata[i] = 1;
      continue;
    }
    lum[i] = sceneLum(r, g, b);
  }
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const i = row + x;
      if (nodata[i]) continue;
      const o = i * 4;
      const r = pixels[o];
      const g = pixels[o + 1];
      const b = pixels[o + 2];
      if (isSceneWater(r, g, b)) {
        out[o] = r;
        out[o + 1] = g;
        out[o + 2] = b;
        out[o + 3] = 255;
        continue;
      }
      let sum = 0;
      let n = 0;
      let touch = false;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= height) {
          touch = true;
          continue;
        }
        const yrow = yy * width;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= width) {
            touch = true;
            continue;
          }
          const j = yrow + xx;
          if (nodata[j]) {
            touch = true;
            continue;
          }
          sum += lum[j];
          n++;
        }
      }
      const mean = n > 0 ? sum / n : lum[i];
      const value = lum[i];
      const darkCut = value <= SCENE_CUT_MAX && mean <= SCENE_CUT_MAX + 4;
      const thinSeam = value <= 36 && mean - value >= 28;
      const edgeFringe = touch && value < 30;
      if (darkCut || thinSeam || edgeFringe) continue;
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = b;
      out[o + 3] = 255;
    }
  }
  return out;
}

/** Close a one or two pixel seam by borrowing the real neighbours. */
function fillThinHoles(
  pixels: Uint8ClampedArray,
  winner: Uint16Array,
  width: number,
  height: number
): void {
  const next = new Uint8ClampedArray(pixels);
  const nextWinner = new Uint16Array(winner);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const o = i * 4;
      if (pixels[o + 3] !== 0) continue;
      let n = 0;
      let rs = 0;
      let gs = 0;
      let bs = 0;
      let donor = 65535;
      for (let dy = -2; dy <= 2; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= height) continue;
        for (let dx = -2; dx <= 2; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= width) continue;
          const j = yy * width + xx;
          const jo = j * 4;
          if (pixels[jo + 3] === 0) continue;
          n++;
          rs += pixels[jo];
          gs += pixels[jo + 1];
          bs += pixels[jo + 2];
          if (donor === 65535) donor = winner[j];
        }
      }
      if (n < 8) continue;
      next[o] = Math.round(rs / n);
      next[o + 1] = Math.round(gs / n);
      next[o + 2] = Math.round(bs / n);
      next[o + 3] = 255;
      nextWinner[i] = donor;
    }
  }
  pixels.set(next);
  winner.set(nextWinner);
}

/**
 * Blend only along a seam or a hole, three pixels deep. The middle of a
 * pass stays sharp. Empty pixels are left out of the average.
 */
function blendSeams(
  pixels: Uint8ClampedArray,
  winner: Uint16Array,
  width: number,
  height: number
): void {
  const edge = new Uint8Array(width * height);
  const tally = new Uint8Array(16);
  const seen: number[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (pixels[i * 4 + 3] === 0) continue;
      const id = winner[i];
      let hole = false;
      seen.length = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= height) continue;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const xx = x + dx;
          if (xx < 0 || xx >= width) continue;
          const j = yy * width + xx;
          if (pixels[j * 4 + 3] === 0) {
            hole = true;
            continue;
          }
          const next = winner[j];
          if (next === id || next >= tally.length) continue;
          if (tally[next] === 0) seen.push(next);
          tally[next]++;
        }
      }
      let side = false;
      for (const pass of seen) {
        if (tally[pass] >= 3) side = true;
        tally[pass] = 0;
      }
      if (hole || side) edge[i] = 1;
    }
  }
  const band = new Uint8Array(edge);
  for (let step = 0; step < 3; step++) {
    const grown = new Uint8Array(band);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        if (!band[i]) continue;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = y + dy;
          if (yy < 0 || yy >= height) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx;
            if (xx < 0 || xx >= width) continue;
            grown[yy * width + xx] = 1;
          }
        }
      }
    }
    band.set(grown);
  }
  const src = new Uint8ClampedArray(pixels);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const o = i * 4;
      if (!band[i] || src[o + 3] === 0) continue;
      let n = 0;
      let rs = 0;
      let gs = 0;
      let bs = 0;
      for (let dy = -3; dy <= 3; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= height) continue;
        for (let dx = -3; dx <= 3; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= width) continue;
          const jo = (yy * width + xx) * 4;
          if (src[jo + 3] === 0) continue;
          n++;
          rs += src[jo];
          gs += src[jo + 1];
          bs += src[jo + 2];
        }
      }
      if (n === 0) continue;
      pixels[o] = Math.round(rs / n);
      pixels[o + 1] = Math.round(gs / n);
      pixels[o + 2] = Math.round(bs / n);
    }
  }
}

/** Soften a stair-step hole edge over three pixels. Interior stays opaque. */
function featherHoleEdge(
  pixels: Uint8ClampedArray,
  width: number,
  height: number
): void {
  const srcAlpha = new Uint8Array(width * height);
  for (let i = 0; i < srcAlpha.length; i++) {
    srcAlpha[i] = pixels[i * 4 + 3] === 0 ? 0 : 1;
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (srcAlpha[i] === 0) continue;
      let dist = 4;
      for (let dy = -3; dy <= 3; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= height) continue;
        for (let dx = -3; dx <= 3; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= width) continue;
          if (srcAlpha[yy * width + xx] !== 0) continue;
          const step = Math.max(Math.abs(dx), Math.abs(dy));
          if (step < dist) dist = step;
        }
      }
      if (dist >= 4) continue;
      pixels[i * 4 + 3] = Math.round((255 * dist) / 3);
    }
  }
}

/**
 * Paint the passes together. The least cloudy real pixel wins. A black
 * cut and a dark tile seam are dropped, thin gaps are borrowed from the
 * ground beside them, and the remaining edge fades so the stair softens.
 * Anything still empty stays transparent. Pass `width` for that cleanup.
 * Without it, each pixel is only ranked, which is what the small tests use.
 */
export function compositeScene(
  layers: readonly SceneLayerPixels[],
  width = 0
): Uint8ClampedArray {
  const pixelCount =
    layers.length > 0 ? Math.floor(layers[0].pixels.length / 4) : 0;
  const height = width > 0 ? Math.floor(pixelCount / width) : 0;
  const spatial = width > 1 && height > 1 && width * height === pixelCount;
  const prepared = spatial
    ? layers.map((layer) => ({
        ...layer,
        pixels: scrubScenePass(layer.pixels, width, height),
      }))
    : layers;
  const out = new Uint8ClampedArray(pixelCount * 4);
  const rank = new Float32Array(pixelCount);
  const winner = new Uint16Array(pixelCount);
  winner.fill(65535);
  for (let pass = 0; pass < prepared.length; pass++) {
    const bonus = Math.min(1, Math.max(0, prepared[pass].clear)) * 0.002;
    const pixels = prepared[pass].pixels;
    for (let i = 0; i < pixelCount; i++) {
      const o = i * 4;
      const r = pixels[o];
      const g = pixels[o + 1];
      const b = pixels[o + 2];
      if (spatial) {
        if (pixels[o + 3] === 0) continue;
      } else if (isSceneNoData(r, g, b)) continue;
      const quality = sceneClarity(sceneLum(r, g, b)) + bonus;
      // A few levels of brightness is noise. Replacing on that flickers
      // the winner and the seam blend would soften the whole photo.
      const haveGround = rank[i] >= 1;
      const ground = quality >= 1;
      if (haveGround && ground && quality < rank[i] + 0.08) continue;
      if (quality <= rank[i]) continue;
      rank[i] = quality;
      winner[i] = pass;
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = b;
      out[o + 3] = 255;
    }
  }
  if (!spatial) return out;
  fillThinHoles(out, winner, width, height);
  blendSeams(out, winner, width, height);
  featherHoleEdge(out, width, height);
  return out;
}

/**
 * Share of the image that is still a hole or flat bright cloud. A soft
 * edge pixel counts with the hole. Ground, including a bright shore, does
 * not.
 */
export function sceneUnclearFraction(pixels: Uint8ClampedArray): number {
  const total = Math.floor(pixels.length / 4);
  if (total === 0) return 1;
  let bad = 0;
  for (let i = 0; i < total; i++) {
    const o = i * 4;
    if (pixels[o + 3] < 128) {
      bad++;
      continue;
    }
    const r = pixels[o];
    const g = pixels[o + 1];
    const b = pixels[o + 2];
    const lum = sceneLum(r, g, b);
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    if (lum >= 242 || (lum >= 210 && sat <= 18)) bad++;
  }
  return bad / total;
}

/** Share of a composited image that is still empty. */
export function sceneGapFraction(pixels: Uint8ClampedArray): number {
  const total = Math.floor(pixels.length / 4);
  if (total === 0) return 1;
  let holes = 0;
  for (let i = 0; i < total; i++) {
    if (pixels[i * 4 + 3] === 0) holes++;
  }
  return holes / total;
}

function plainDay(
  date: string
): { day: number; month: string; year: string } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return null;
  const month = PLAIN_MONTHS[Number(match[2]) - 1];
  if (!month) return null;
  return { day: Number(match[3]), month, year: match[1] };
}

/** Chip line for one pass or a short run of them. */
export function plainMosaicStatus(passes: readonly ScenePass[]): string {
  if (passes.length === 0) return "No clear photo for this month";
  if (passes.length === 1) {
    return plainSceneStatus({
      layer: passes[0].layer,
      date: passes[0].date,
      score: 1,
    });
  }
  const ids = new Set(passes.map((pass) => pass.layer.id));
  const satellite =
    ids.size > 1
      ? "Satellite"
      : passes[0].layer.id === "hls-l30"
        ? "Landsat"
        : "Sentinel-2";
  const dates = passes.map((pass) => pass.date).sort();
  const first = plainDay(dates[0]);
  const last = plainDay(dates[dates.length - 1]);
  if (!first || !last) return `${satellite} photos`;
  if (first.month === last.month && first.year === last.year) {
    return `${satellite} photos, ${first.day} to ${last.day} ${first.month} ${first.year}`;
  }
  return `${satellite} photos, ${first.day} ${first.month} ${first.year} to ${last.day} ${last.month} ${last.year}`;
}

async function probeDay(
  layer: SceneLayer,
  bounds: Bounds,
  date: string,
  signal?: AbortSignal
): Promise<DayCoverage | null> {
  try {
    const parts = splitBoundsAtAntimeridian(bounds);
    const widths = allocateBoundsPartWidths(parts, SCENE_THUMB);
    const bitmaps = await Promise.all(
      parts.map((part, index) =>
        fetchBlob(
          gibsRegionUrl(layer.wmsLayer, part.bounds, date, {
            width: widths[index],
            height: SCENE_THUMB,
          }),
          { retries: 0, timeoutMs: 8000, signal }
        ).then((blob) => createImageBitmap(blob))
      )
    );
    const canvas = document.createElement("canvas");
    canvas.width = SCENE_THUMB;
    canvas.height = SCENE_THUMB;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      for (const bitmap of bitmaps) bitmap.close();
      return null;
    }
    let x = 0;
    for (let i = 0; i < bitmaps.length; i++) {
      ctx.drawImage(bitmaps[i], x, 0, widths[i], SCENE_THUMB);
      bitmaps[i].close();
      x += widths[i];
    }
    const pixels = ctx.getImageData(0, 0, SCENE_THUMB, SCENE_THUMB).data;
    const shade = new Uint8Array(SCENE_THUMB * SCENE_THUMB);
    const mask = new Uint8Array(shade.length);
    let photo = 0;
    let clear = 0;
    for (let i = 0; i < shade.length; i++) {
      const o = i * 4;
      const r = pixels[o];
      const g = pixels[o + 1];
      const b = pixels[o + 2];
      if (isSceneNoData(r, g, b)) continue;
      const lum = sceneLum(r, g, b);
      // The black cut is not a photo. Dark water is.
      if (lum <= SCENE_CUT_MAX && !isSceneWater(r, g, b)) continue;
      const value = Math.max(1, Math.min(255, Math.round(lum)));
      shade[i] = value;
      mask[i] = 1;
      photo++;
      if (value < SCENE_HAZE_MIN) clear++;
    }
    const total = shade.length || 1;
    return {
      layer,
      date,
      mask,
      shade,
      cover: photo / total,
      clear: clear / total,
    };
  } catch {
    return null;
  }
}

async function probeLayer(
  layer: SceneLayer,
  bounds: Bounds,
  dates: readonly string[],
  signal: AbortSignal | undefined,
  gridSize: number
): Promise<{ days: DayCoverage[]; union: number; clearWithinPhoto: number }> {
  const days: DayCoverage[] = [];
  let next = 0;
  let finished = 0;
  const cells = SCENE_THUMB * SCENE_THUMB;
  const best = new Uint16Array(cells);
  let filled = false;

  function tally(): { photo: number; clear: number } {
    let photo = 0;
    let clear = 0;
    for (let i = 0; i < cells; i++) {
      const value = best[i];
      if (value <= SCENE_CUT_MAX) continue;
      photo++;
      if (value < SCENE_HAZE_MIN) clear++;
    }
    return { photo, clear };
  }

  async function worker(): Promise<void> {
    while (!filled && !signal?.aborted) {
      const index = next++;
      if (index >= dates.length) return;
      const day = await probeDay(layer, bounds, dates[index], signal);
      finished++;
      if (day?.shade && day.shade.length === cells) {
        days.push(day);
        const shade = day.shade;
        for (let i = 0; i < cells; i++) {
          const value = shade[i];
          if (value === 0) continue;
          const prev = best[i];
          if (prev === 0 || value < prev) best[i] = value;
        }
      }
      const stats = tally();
      if (
        sceneProbeFilled({
          finished,
          gridSize,
          photo: stats.photo,
          clear: stats.clear,
          total: cells,
        })
      ) {
        filled = true;
      }
    }
  }

  const workers = Math.min(SCENE_PROBE_CONCURRENCY, Math.max(1, dates.length));
  if (dates.length > 0) {
    await Promise.all(Array.from({ length: workers }, () => worker()));
  }
  const stats = tally();
  const union = cells > 0 ? stats.photo / cells : 0;
  const clearWithinPhoto = stats.photo > 0 ? stats.clear / stats.photo : 0;
  return { days, union, clearWithinPhoto };
}

/**
 * Passes that together fill the drawn box, plus a tighter frame when the
 * photos never reach an edge. Null when the month has no usable photo.
 */
export async function pickSceneFill(
  bounds: Bounds,
  ym: YearMonth,
  signal?: AbortSignal
): Promise<SceneFill | null> {
  const order = monthProbeOrder(ym);
  const grid = candidateDates(ym).length;
  const sentinel = await probeLayer(
    SCENE_LAYERS[0],
    bounds,
    order,
    signal,
    grid
  );
  let days = sentinel.days;
  if (
    sceneNeedsLandsat(sentinel.union, sentinel.clearWithinPhoto) &&
    !signal?.aborted
  ) {
    const landsat = await probeLayer(
      SCENE_LAYERS[1],
      bounds,
      order.slice(0, grid),
      signal,
      grid
    );
    days = days.concat(landsat.days);
  }
  const picked = selectMosaic(days);
  if (picked.length === 0) return null;
  const width = Math.round(Math.sqrt(picked[0].mask.length));
  const mask = new Uint8Array(picked[0].mask.length);
  for (const day of picked) {
    for (let i = 0; i < mask.length; i++) if (day.mask[i]) mask[i] = 1;
  }
  const fit = frameFromMask(mask, width, width, bounds);
  return {
    passes: picked.map((day) => ({
      layer: day.layer,
      date: day.date,
      clear: day.clear,
    })),
    frame: fit.frame,
    gap: fit.gap,
  };
}
