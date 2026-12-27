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
/**
 * A first close-up photo has to cover most of the drawn box. A thin
 * swath edge can pass the usable score and still leave the view as a blur.
 */
export const SCENE_PARTIAL_COVER = 0.5;

/**
 * A first close-up day is draped only when it covers most of the box and
 * most of that photo is clear. A cloudy day can cover the box and still
 * leave the view as a blur.
 */
export function scenePartialReady(day: {
  cover: number;
  clear: number;
}): boolean {
  if (!(day.cover >= SCENE_PARTIAL_COVER)) return false;
  if (!(day.cover > 0)) return false;
  return day.clear / day.cover >= SCENE_MOSTLY_CLOUD;
}

/**
 * The first close-up picture, or null when that day is too thin or too
 * cloudy to drape. Later days still fill holes after this one is shown.
 */
export function scenePartialFill(day: DayCoverage): SceneFill | null {
  if (!scenePartialReady(day)) return null;
  return {
    passes: [{ layer: day.layer, date: day.date, clear: day.clear }],
    frame: null,
    gap: day.clear < SCENE_CLEAR_WITHIN,
  };
}

/** Coverage score above which we stop searching (good enough). */
const GOOD_ENOUGH_SCORE = 0.35;
/**
 * Cap simultaneous thumbnail requests so selecting a study scene does not
 * monopolize the browser connection pool or compete excessively with globe
 * imagery. This limits request pressure only; it does not change candidate
 * dates or coverage scoring.
 */
export const SCENE_PROBE_CONCURRENCY = 5;

/** Stop looking for a close-up day after this long and say so. */
export const SCENE_PICK_TIMEOUT_MS = 10_000;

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
 * The thumbnail is fine enough that a cloud rectangle is not averaged
 * into the forest around it.
 */
export const SCENE_THUMB = 256;
/** Stop once the passes together cover this share of the box. */
export const SCENE_FILL_TARGET = 0.985;
/** A pass has to add at least this much new ground to be worth a download. */
export const SCENE_MIN_NEW = 0.005;
/** How many full photos to drape. Past this the rest is a gap note. */
export const SCENE_MAX_PASSES = 8;
/**
 * A day is mostly cloud when less than half of its photo is clear ground.
 * The banner then prefers a clearer day that was already fetched.
 */
export const SCENE_MOSTLY_CLOUD = 0.5;
/**
 * Share of the framed view that can still be empty before the close-up
 * says so. Smaller than this, the hole is a speck, not a missing swath.
 */
export const SCENE_HOLE_FRACTION = 0.02;
/** Empty edges at least this wide are cropped out of the view. */
const SCENE_CROP_EDGE = 0.92;
/**
 * HLS true-colour JPEGs paint unimaged ground black. Channel values through
 * 12 are that mask (a JPEG fringe reaches the low teens). Lake water can sit
 * this dark too, so a black pixel counts as empty only when it joins the
 * edge of the picture. Bright cloud is a real pixel, not a hole.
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

/** How many cloud pixels a later pass replaced with ground. */
export interface CloudFillReport {
  /** Index of the later pass that replaced the most cloud. -1 when none did. */
  pass: number;
  pixels: number;
}

export function monthProbeOrder(ym: YearMonth): string[] {
  const daysInMonth = new Date(Date.UTC(ym.year, ym.month, 0)).getUTCDate();
  const mm = String(ym.month).padStart(2, "0");
  const all: string[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    all.push(`${ym.year}-${mm}-${String(day).padStart(2, "0")}`);
  }
  const grid = new Set(candidateDates(ym));
  // The days between the sample, newest first. A clear pass late in the
  // month is the one that usually covers a cloud the sample left behind.
  const between = all.filter((date) => !grid.has(date));
  between.reverse();
  return [...all.filter((date) => grid.has(date)), ...between];
}

function isSceneNoData(r: number, g: number, b: number): boolean {
  return (
    r <= SCENE_NODATA_MAX && g <= SCENE_NODATA_MAX && b <= SCENE_NODATA_MAX
  );
}

/**
 * Dark pixels that touch the picture edge, walking through other dark
 * pixels. The black swath reaches the edge. Lake water sits inside the
 * land and does not.
 */
function sceneBorderCut(
  pixels: Uint8ClampedArray,
  width: number,
  height: number
): Uint8Array {
  const count = width * height;
  const dark = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const o = i * 4;
    const r = pixels[o];
    const g = pixels[o + 1];
    const b = pixels[o + 2];
    if (isSceneWater(r, g, b)) continue;
    if (isSceneNoData(r, g, b) || sceneLum(r, g, b) <= SCENE_CUT_MAX) {
      dark[i] = 1;
    }
  }
  const cut = new Uint8Array(count);
  const stack: number[] = [];
  const push = (index: number): void => {
    if (dark[index] === 0 || cut[index] === 1) return;
    cut[index] = 1;
    stack.push(index);
  };
  for (let x = 0; x < width; x++) {
    push(x);
    push((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    push(y * width);
    push(y * width + width - 1);
  }
  while (stack.length > 0) {
    const index = stack.pop() ?? 0;
    const x = index % width;
    const y = (index - x) / width;
    if (x > 0) push(index - 1);
    if (x + 1 < width) push(index + 1);
    if (y > 0) push(index - width);
    if (y + 1 < height) push(index + width);
  }
  return cut;
}

function sceneLum(r: number, g: number, b: number): number {
  return (r + g + b) / 3;
}

/**
 * Dark water is a photo. Blue water is the usual case. Lake water in HLS
 * can also be green-black, which the black cut is not: the cut is grey.
 */
function isSceneWater(r: number, g: number, b: number): boolean {
  const lum = sceneLum(r, g, b);
  if (lum >= 80) return false;
  if (b > r + 8 && b + 6 >= g) return true;
  if (isSceneNoData(r, g, b)) return false;
  const sat = Math.max(r, g, b) - Math.min(r, g, b);
  return lum <= SCENE_CUT_MAX && sat >= 8;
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

/**
 * Share of the photographed ground that can still be cloud before we
 * stop asking for another day. A thumbnail can look nearly clear while
 * the full photo is still white, and the day that clears those pixels
 * can sit early in the month, after the recent days. Keep asking while
 * any cloud is left in the thumbnail.
 */
export const SCENE_CLOUD_REMAIN = 0;

/**
 * The sample is done and the thumbnail has no cloud left. A box that
 * still has a bright pixel keeps asking, so an earlier clear day can
 * replace it.
 */
export function sceneCloudSettled(stats: SceneProbeStats): boolean {
  if (!sceneProbeFilled(stats)) return false;
  if (stats.photo <= 0) return false;
  return stats.clear / stats.photo >= 1 - SCENE_CLOUD_REMAIN;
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
  const width = Math.round(Math.sqrt(count));
  if (width > 1 && width * width === count) {
    const cut = sceneBorderCut(pixels, width, width);
    for (let i = 0; i < count; i++) if (cut[i] === 0) mask[i] = 1;
    return mask;
  }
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

/** Share of a day's photo that is clear ground. Cloud over the whole box is 0. */
export function dayOpenness(day: DayCoverage): number {
  if (!(day.cover > 0)) return 0;
  return day.clear / day.cover;
}

/**
 * The day the banner names, from days already fetched. Among days that are
 * at least half clear, the most recent one. When every day is mostly cloud,
 * the clearest, and a later day wins a tie.
 */
export function preferClearDay(
  days: readonly DayCoverage[]
): DayCoverage | null {
  const usable = days.filter((day) => day.cover >= MIN_USABLE_SCORE);
  if (usable.length === 0) return null;
  const clearEnough = usable.filter(
    (day) => dayOpenness(day) >= SCENE_MOSTLY_CLOUD
  );
  if (clearEnough.length > 0) {
    return clearEnough.reduce((best, day) =>
      day.date > best.date ? day : best
    );
  }
  return usable.reduce((best, day) => {
    const gap = dayOpenness(day) - dayOpenness(best);
    if (gap > 1e-6) return day;
    if (gap < -1e-6) return best;
    return day.date > best.date ? day : best;
  });
}

/**
 * Put the named day first so the banner and the top of the mosaic agree.
 * Other passes stay, so a swath that day missed can still fill. The list
 * never grows past the drape limit.
 */
export function leadWithClearDay(
  days: readonly DayCoverage[],
  picked: readonly DayCoverage[],
  maxPasses = SCENE_MAX_PASSES
): DayCoverage[] {
  const lead = preferClearDay(days);
  if (!lead) return picked.slice(0, maxPasses);
  const rest = picked.filter(
    (day) => !(day.date === lead.date && day.layer.id === lead.layer.id)
  );
  return [lead, ...rest].slice(0, maxPasses);
}

function shadeIsCloud(value: number): boolean {
  return value >= SCENE_HAZE_MIN;
}

function shadeIsGround(value: number): boolean {
  return value > SCENE_CUT_MAX && value < SCENE_HAZE_MIN;
}

/**
 * A day already probed whose ground covers the lead day's cloud.
 * Null when the lead is almost clear, or when no fetched day is clear
 * in those pixels. This does not start a new date search.
 */
export function cloudDonorDay(
  days: readonly DayCoverage[],
  lead: DayCoverage
): DayCoverage | null {
  const shade = lead.shade;
  if (!shade || shade.length === 0) return null;
  let cloud = 0;
  for (let i = 0; i < shade.length; i++) {
    if (shadeIsCloud(shade[i])) cloud++;
  }
  if (cloud < shade.length * 0.04) return null;
  let best: DayCoverage | null = null;
  let bestCleared = 0;
  for (const day of days) {
    if (day.date === lead.date && day.layer.id === lead.layer.id) continue;
    const donor = day.shade;
    if (!donor || donor.length !== shade.length) continue;
    let cleared = 0;
    for (let i = 0; i < shade.length; i++) {
      if (shadeIsCloud(shade[i]) && shadeIsGround(donor[i])) cleared++;
    }
    if (cleared < cloud * 0.12) continue;
    if (
      best === null ||
      cleared > bestCleared ||
      (cleared === bestCleared && day.date > best.date)
    ) {
      best = day;
      bestCleared = cleared;
    }
  }
  return best;
}

/**
 * Keep the named day first, and add one already-probed day that clears
 * its cloud when that day is not already in the mosaic. The list never
 * grows past the drape limit.
 */
export function withCloudDonor(
  days: readonly DayCoverage[],
  picked: readonly DayCoverage[],
  maxPasses = SCENE_MAX_PASSES
): DayCoverage[] {
  const lead = picked[0];
  if (!lead) return [];
  const donor = cloudDonorDay(days, lead);
  if (!donor) return picked.slice(0, maxPasses);
  const already = picked.some(
    (day) => day.date === donor.date && day.layer.id === donor.layer.id
  );
  if (already) return picked.slice(0, maxPasses);
  const rest = picked.slice(1);
  return [lead, donor, ...rest].slice(0, maxPasses);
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

  // A column that is almost empty is the black margin, even when one
  // pixel still touches the outer edge. A diagonal swath keeps a real
  // share of each column, so its box stays.
  const edge = solidEdge(mask, width, minC, maxC, minR, maxR);
  const c0 = edge.c0;
  const c1 = edge.c1;
  const r0 = edge.r0;
  const r1 = edge.r1;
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

/**
 * First and last row and column that are actually a photo.
 * Below this share, the line is the empty margin of a swath.
 */
const SOLID_EDGE = 0.2;

function solidEdge(
  mask: Uint8Array,
  width: number,
  minC: number,
  maxC: number,
  minR: number,
  maxR: number
): { c0: number; c1: number; r0: number; r1: number } {
  const col = (c: number): number => {
    let n = 0;
    for (let r = minR; r <= maxR; r++) if (mask[r * width + c]) n++;
    return n / Math.max(1, maxR - minR + 1);
  };
  const row = (r: number): number => {
    let n = 0;
    const start = r * width;
    for (let c = minC; c <= maxC; c++) if (mask[start + c]) n++;
    return n / Math.max(1, maxC - minC + 1);
  };
  let c0 = minC;
  let c1 = maxC;
  let r0 = minR;
  let r1 = maxR;
  while (c0 < c1 && col(c0) < SOLID_EDGE) c0++;
  while (c1 > c0 && col(c1) < SOLID_EDGE) c1--;
  while (r0 < r1 && row(r0) < SOLID_EDGE) r0++;
  while (r1 > r0 && row(r1) < SOLID_EDGE) r1--;
  return { c0, c1, r0, r1 };
}

/**
 * Cut a photo back to the pixels that are actually there.
 * A pass that never reached one side leaves a band of the base map.
 * Null when the photo already meets every edge, so a soft rim stays put.
 */
export function cropOpaqueScene(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  bounds: Bounds
): {
  pixels: Uint8ClampedArray;
  width: number;
  height: number;
  frame: Bounds;
} | null {
  if (!(bounds.east > bounds.west) || !(bounds.north > bounds.south))
    return null;
  const count = width * height;
  if (width < 2 || height < 2 || pixels.length < count * 4) return null;
  const mask = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    if (pixels[i * 4 + 3] >= 128) mask[i] = 1;
  }
  const fit = frameFromMask(mask, width, height, bounds);
  if (!fit.frame) return null;
  const lonSpan = bounds.east - bounds.west;
  const latSpan = bounds.north - bounds.south;
  const c0 = Math.max(
    0,
    Math.min(
      width - 1,
      Math.floor(((fit.frame.west - bounds.west) / lonSpan) * width)
    )
  );
  const c1 = Math.max(
    c0 + 1,
    Math.min(
      width,
      Math.ceil(((fit.frame.east - bounds.west) / lonSpan) * width)
    )
  );
  const r0 = Math.max(
    0,
    Math.min(
      height - 1,
      Math.floor(((bounds.north - fit.frame.north) / latSpan) * height)
    )
  );
  const r1 = Math.max(
    r0 + 1,
    Math.min(
      height,
      Math.ceil(((bounds.north - fit.frame.south) / latSpan) * height)
    )
  );
  const croppedW = c1 - c0;
  const croppedH = r1 - r0;
  const cropped = new Uint8ClampedArray(croppedW * croppedH * 4);
  for (let y = 0; y < croppedH; y++) {
    const src = ((r0 + y) * width + c0) * 4;
    cropped.set(pixels.subarray(src, src + croppedW * 4), y * croppedW * 4);
  }
  return {
    pixels: cropped,
    width: croppedW,
    height: croppedH,
    frame: fit.frame,
  };
}

export interface SceneLayerPixels {
  pixels: Uint8ClampedArray;
  clear: number;
  /**
   * 1 where this scene's cloud mask says the pixel is cloud.
   * Omitted when the scene has no mask. Colour is the fallback.
   */
  cloud?: Uint8Array;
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
  const nodata = sceneBorderCut(pixels, width, height);
  const lum = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    if (nodata[i]) continue;
    const o = i * 4;
    lum[i] = sceneLum(pixels[o], pixels[o + 1], pixels[o + 2]);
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
      // Interior dark water is a photo. The black cut was already dropped
      // because it joins the edge of the picture.
      if (isSceneWater(r, g, b) || lum[i] <= SCENE_CUT_MAX) {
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
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      const water = isSceneWater(r, g, b);
      const darkCut = value <= SCENE_CUT_MAX && mean <= SCENE_CUT_MAX + 4;
      // A grey block whose neighbours are grey too is the black notch, not
      // a road. A dark line with bright ground beside it is left for the seam pass.
      const greyNotch =
        touch && !water && sat <= 14 && value <= 56 && mean <= 60;
      const thinSeam = value <= 36 && mean - value >= 28;
      // The swath edge is a ramp from black to ground. Drop that ramp.
      // Interior forest is not touching empty pixels, so it stays.
      const edgeFringe = touch && !water && value < 72 && sat <= 20;
      if (darkCut || greyNotch || thinSeam || edgeFringe) continue;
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
  // Two clear days can trade the winning pixel from one neighbour to the
  // next. Blending every one of those changes softens the whole photo.
  // A real swath edge is a thin line. Hole edges still blend either way.
  let flips = 0;
  let pairs = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (pixels[i * 4 + 3] === 0) continue;
      if (x + 1 < width && pixels[(i + 1) * 4 + 3] !== 0) {
        pairs++;
        if (winner[i] !== winner[i + 1]) flips++;
      }
      if (y + 1 < height && pixels[(i + width) * 4 + 3] !== 0) {
        pairs++;
        if (winner[i] !== winner[i + width]) flips++;
      }
    }
  }
  const noisyWinners = pairs > 0 && flips / pairs > 0.08;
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
      if (hole || (!noisyWinners && side)) edge[i] = 1;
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

function pixelIsCloud(r: number, g: number, b: number): boolean {
  const lum = sceneLum(r, g, b);
  const sat = Math.max(r, g, b) - Math.min(r, g, b);
  return lum >= 200 && sat <= 22;
}

/**
 * Cloud from one day is often a stack of hard white tiles. Blend a straight
 * jump between cloud pixels, and soften the cliff where that cloud meets
 * ground. Forest and water are left alone.
 */
function blendCloudSeams(
  pixels: Uint8ClampedArray,
  width: number,
  height: number
): void {
  if (width < 16 || height < 16) return;
  const count = width * height;
  const cloud = new Uint8Array(count);
  const lum = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const o = i * 4;
    if (pixels[o + 3] === 0) continue;
    const r = pixels[o];
    const g = pixels[o + 1];
    const b = pixels[o + 2];
    lum[i] = sceneLum(r, g, b);
    if (pixelIsCloud(r, g, b)) cloud[i] = 1;
  }
  const seam = new Uint8Array(count);
  const markVertical = (x: number): void => {
    for (let y = 0; y < height; y++) {
      for (let dx = -2; dx <= 2; dx++) {
        const xx = x + dx;
        if (xx < 0 || xx >= width) continue;
        const i = y * width + xx;
        if (cloud[i]) seam[i] = 1;
      }
    }
  };
  const markHorizontal = (y: number): void => {
    for (let x = 0; x < width; x++) {
      for (let dy = -2; dy <= 2; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= height) continue;
        const i = yy * width + x;
        if (cloud[i]) seam[i] = 1;
      }
    }
  };
  const minRun = (axis: number): number => Math.max(4, Math.floor(axis * 0.15));
  for (let x = 1; x < width; x++) {
    let jumps = 0;
    for (let y = 0; y < height; y++) {
      const i = y * width + x;
      const j = i - 1;
      if (!cloud[i] || !cloud[j]) continue;
      if (Math.abs(lum[i] - lum[j]) >= 18) jumps++;
    }
    if (jumps >= minRun(height)) markVertical(x);
  }
  for (let y = 1; y < height; y++) {
    let jumps = 0;
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const j = i - width;
      if (!cloud[i] || !cloud[j]) continue;
      if (Math.abs(lum[i] - lum[j]) >= 18) jumps++;
    }
    if (jumps >= minRun(width)) markHorizontal(y);
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (!cloud[i] || seam[i]) continue;
      let touch = false;
      for (let dy = -2; dy <= 2 && !touch; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= height) continue;
        for (let dx = -2; dx <= 2; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= width) continue;
          const j = yy * width + xx;
          if (pixels[j * 4 + 3] === 0) continue;
          if (!cloud[j]) {
            touch = true;
            break;
          }
        }
      }
      if (touch) seam[i] = 1;
    }
  }
  const src = new Uint8ClampedArray(pixels);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (!seam[i]) continue;
      const o = i * 4;
      let n = 0;
      let rs = 0;
      let gs = 0;
      let bs = 0;
      let cn = 0;
      let cr = 0;
      let cg = 0;
      let cb = 0;
      for (let dy = -2; dy <= 2; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= height) continue;
        for (let dx = -2; dx <= 2; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= width) continue;
          const j = yy * width + xx;
          const jo = j * 4;
          if (src[jo + 3] === 0) continue;
          n++;
          rs += src[jo];
          gs += src[jo + 1];
          bs += src[jo + 2];
          if (cloud[j]) {
            cn++;
            cr += src[jo];
            cg += src[jo + 1];
            cb += src[jo + 2];
          }
        }
      }
      const againstGround = n > cn;
      const useN = againstGround ? n : cn;
      if (useN === 0) continue;
      const useR = againstGround ? rs : cr;
      const useG = againstGround ? gs : cg;
      const useB = againstGround ? bs : cb;
      // A cloud tile seam becomes the neighbourhood average. The edge
      // against ground only leans that way, so forest is not painted white.
      const mix = againstGround ? 0.45 : 1;
      pixels[o] = Math.round(src[o] * (1 - mix) + (useR / useN) * mix);
      pixels[o + 1] = Math.round(src[o + 1] * (1 - mix) + (useG / useN) * mix);
      pixels[o + 2] = Math.round(src[o + 2] * (1 - mix) + (useB / useN) * mix);
    }
  }
}

/**
 * One more pass after the passes are painted together. A grey notch that
 * survived the per-pass scrub, because a brighter day sat beside it, is
 * still the black cut. Ground and water stay.
 */
function cleanOuterFringe(
  pixels: Uint8ClampedArray,
  width: number,
  height: number
): void {
  const count = width * height;
  // A thick grey notch peels one pixel at a time, now that its inside is empty.
  for (let pass = 0; pass < 6; pass++) {
    const removed = cleanOuterFringeOnce(pixels, width, height, count);
    if (removed === 0) return;
  }
}

function cleanOuterFringeOnce(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  count: number
): number {
  const drop = new Uint8Array(count);
  let removed = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const o = i * 4;
      if (pixels[o + 3] === 0) continue;
      const r = pixels[o];
      const g = pixels[o + 1];
      const b = pixels[o + 2];
      if (isSceneWater(r, g, b) || isSceneNoData(r, g, b)) continue;
      const value = sceneLum(r, g, b);
      if (value <= SCENE_CUT_MAX) continue;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      let touch = false;
      let sum = 0;
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= height) {
          touch = true;
          continue;
        }
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= width) {
            touch = true;
            continue;
          }
          const jo = (yy * width + xx) * 4;
          if (pixels[jo + 3] === 0) {
            touch = true;
            continue;
          }
          sum += sceneLum(pixels[jo], pixels[jo + 1], pixels[jo + 2]);
          n++;
        }
      }
      const mean = n > 0 ? sum / n : value;
      const greyNotch = touch && sat <= 14 && value <= 56 && mean <= 60;
      const edgeFringe = touch && value < 72 && sat <= 20;
      if (greyNotch || edgeFringe) drop[i] = 1;
    }
  }
  for (let i = 0; i < count; i++) {
    if (!drop[i]) continue;
    pixels[i * 4 + 3] = 0;
    removed++;
  }
  return removed;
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
 * Largest solid block of the photo. A stair that is only a notch on an
 * otherwise straight edge loses to this rectangle, and the notch is left
 * empty so the map shows through. A diagonal swath keeps too little of
 * the photo, and the caller feathers that edge instead.
 */
function largestOpaqueRect(
  mask: Uint8Array,
  width: number,
  height: number
): { x: number; y: number; w: number; h: number; area: number } {
  const heights = new Uint16Array(width);
  const stack = new Int32Array(width + 1);
  let bestA = 0;
  let bestX = 0;
  let bestY = 0;
  let bestW = 0;
  let bestH = 0;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      heights[x] = mask[row + x] ? heights[x] + 1 : 0;
    }
    let top = 0;
    stack[top++] = -1;
    for (let x = 0; x <= width; x++) {
      const h = x === width ? 0 : heights[x];
      while (top > 1 && heights[stack[top - 1]] >= h) {
        const sh = heights[stack[--top]];
        const sx = stack[top - 1] + 1;
        const rw = x - sx;
        const area = sh * rw;
        if (area > bestA) {
          bestA = area;
          bestX = sx;
          bestY = y - sh + 1;
          bestW = rw;
          bestH = sh;
        }
      }
      stack[top++] = x;
    }
  }
  return { x: bestX, y: bestY, w: bestW, h: bestH, area: bestA };
}

function boxBlur(
  src: Float32Array,
  width: number,
  height: number,
  radius: number
): Float32Array {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  const span = radius * 2 + 1;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let acc = 0;
    for (let x = -radius; x <= radius; x++)
      acc += src[row + Math.min(width - 1, Math.max(0, x))];
    for (let x = 0; x < width; x++) {
      tmp[row + x] = acc / span;
      const leave = x - radius;
      const enter = x + radius + 1;
      acc -= src[row + Math.min(width - 1, Math.max(0, leave))];
      acc += src[row + Math.min(width - 1, Math.max(0, enter))];
    }
  }
  for (let x = 0; x < width; x++) {
    let acc = 0;
    for (let y = -radius; y <= radius; y++) {
      acc += tmp[Math.min(height - 1, Math.max(0, y)) * width + x];
    }
    for (let y = 0; y < height; y++) {
      out[y * width + x] = acc / span;
      const leave = y - radius;
      const enter = y + radius + 1;
      acc -= tmp[Math.min(height - 1, Math.max(0, leave)) * width + x];
      acc += tmp[Math.min(height - 1, Math.max(0, enter)) * width + x];
    }
  }
  return out;
}

/**
 * The swath edge is a stair. A nearly rectangular photo is clipped to the
 * solid block, so the notch is empty and the map shows through. A diagonal
 * swath is feathered instead, wide enough that the stair fades out.
 */
function softenSceneEdge(
  pixels: Uint8ClampedArray,
  width: number,
  height: number
): void {
  if (width < 48 || height < 48) {
    featherHoleEdge(pixels, width, height);
    return;
  }
  const count = width * height;
  const mask = new Uint8Array(count);
  let opaque = 0;
  for (let i = 0; i < count; i++) {
    if (pixels[i * 4 + 3] === 0) continue;
    mask[i] = 1;
    opaque++;
  }
  if (opaque === 0) return;
  const rect = largestOpaqueRect(mask, width, height);
  const clip =
    rect.area >= opaque * 0.82 &&
    rect.w > 8 &&
    rect.h > 8 &&
    rect.area >= count * 0.2;
  if (clip) {
    const x1 = rect.x + rect.w;
    const y1 = rect.y + rect.h;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const inside = x >= rect.x && x < x1 && y >= rect.y && y < y1;
        if (!inside) mask[y * width + x] = 0;
      }
    }
  }
  // The stair is a few pixels of jag. Fade that rim only. A blur
  // measured as a share of the whole picture turns a diagonal pass
  // into a veil, and the map shows through the ground.
  const featherPx = clip ? 12 : 40;
  const factor = Math.max(2, Math.min(8, Math.round(featherPx / 4)));
  const lowW = Math.max(1, Math.floor(width / factor));
  const lowH = Math.max(1, Math.floor(height / factor));
  const low = new Float32Array(lowW * lowH);
  const cell = factor * factor;
  for (let y = 0; y < height; y++) {
    const ly = Math.min(lowH - 1, Math.floor(y / factor));
    for (let x = 0; x < width; x++) {
      if (!mask[y * width + x]) continue;
      const lx = Math.min(lowW - 1, Math.floor(x / factor));
      low[ly * lowW + lx]++;
    }
  }
  for (let i = 0; i < low.length; i++) low[i] /= cell;
  const radius = Math.max(1, Math.round(featherPx / factor));
  const blur = boxBlur(low, lowW, lowH, radius);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const o = i * 4;
      if (!mask[i]) {
        pixels[o + 3] = 0;
        continue;
      }
      const fx = (x + 0.5) / factor - 0.5;
      const fy = (y + 0.5) / factor - 0.5;
      const x0 = Math.floor(fx);
      const y0 = Math.floor(fy);
      const tx = fx - x0;
      const ty = fy - y0;
      const sample = (xx: number, yy: number) => {
        const cx = Math.min(lowW - 1, Math.max(0, xx));
        const cy = Math.min(lowH - 1, Math.max(0, yy));
        return blur[cy * lowW + cx];
      };
      let a =
        sample(x0, y0) * (1 - tx) * (1 - ty) +
        sample(x0 + 1, y0) * tx * (1 - ty) +
        sample(x0, y0 + 1) * (1 - tx) * ty +
        sample(x0 + 1, y0 + 1) * tx * ty;
      // Solid ground stays solid. The fade is only the outer rim,
      // where the neighbourhood is no longer mostly photo.
      if (a >= 0.62) a = 1;
      else a = Math.max(0, a / 0.62);
      pixels[o + 3] = Math.round(a * 255);
    }
  }
}

/**
 * Fade the photo into the base along the image border only.
 * The blur above clamps at that border, so a full rectangle stays a hard
 * frame. A fade measured across the whole picture would veil the ground,
 * so this rim stays under twenty pixels. The camera frames the photo
 * past the chrome, and a longer fade was the soft border.
 */
function featherOuterRim(
  pixels: Uint8ClampedArray,
  width: number,
  height: number
): void {
  const short = Math.min(width, height);
  if (short < 96) return;
  const rim = Math.min(18, Math.max(8, Math.round(short * 0.018)));
  const lastX = width - 1;
  const lastY = height - 1;
  for (let y = 0; y < height; y++) {
    const dy = Math.min(y, lastY - y);
    for (let x = 0; x < width; x++) {
      const edge = Math.min(dy, Math.min(x, lastX - x));
      if (edge >= rim) continue;
      const o = (y * width + x) * 4;
      if (pixels[o + 3] === 0) continue;
      pixels[o + 3] = Math.round(pixels[o + 3] * ((edge + 0.5) / rim));
    }
  }
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const index = Math.min(
    sorted.length - 1,
    Math.max(0, Math.floor(p * (sorted.length - 1)))
  );
  return sorted[index];
}

/**
 * HLS true colour is surface reflectance drawn with a flat byte stretch,
 * so a clear forest sits in a narrow grey-green band. Spread that band
 * and lift the colour a little. A day that is already wide, already a
 * deep green, or already bright sand is left as NASA drew it. Clouds
 * stay white, and a bright river is held back so it does not clip.
 * Empty pixels stay empty.
 */
export function stretchTrueColor(pixels: Uint8ClampedArray): void {
  const count = Math.floor(pixels.length / 4);
  if (count < 48) return;
  const step = Math.max(1, Math.floor(count / 5000));
  const mins: number[] = [];
  const lums: number[] = [];
  const sats: number[] = [];
  for (let i = 0; i < count; i += step) {
    const o = i * 4;
    if (pixels[o + 3] < 200) continue;
    const r = pixels[o];
    const g = pixels[o + 1];
    const b = pixels[o + 2];
    if (isSceneWater(r, g, b)) continue;
    const lum = sceneLum(r, g, b);
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    if (lum < 28) continue;
    if (isPaleCloud(r, g, b) || (lum >= 208 && sat <= 22)) continue;
    mins.push(Math.min(r, g, b));
    lums.push(lum);
    sats.push(sat);
  }
  if (lums.length < 32) return;
  lums.sort((a, b) => a - b);
  sats.sort((a, b) => a - b);
  mins.sort((a, b) => a - b);
  const lumMed = lums[Math.floor(lums.length / 2)];
  const satMed = sats[Math.floor(sats.length / 2)];
  // The middle half, so a few bright rivers do not hide a flat forest.
  const span = percentile(lums, 0.75) - percentile(lums, 0.25);
  // A punchy canopy, a dark leafy pixel, and bright sand already read
  // as a photograph. A hazy pass is the narrow band in the middle.
  if (satMed >= 78) return;
  // Below 50 the picture is a dark forest and a lift crushes the reds.
  // A hazy Amazon sits just above that, around 60, and still needs it.
  if (lumMed > 175 || lumMed < 50) return;
  if (lumMed < 72 && satMed >= 60 && percentile(mins, 0.2) < 48) return;
  if (span >= 32 && satMed >= 42) return;
  const gain = hazeContrastGain(span);
  const satBoost = satMed < 40 ? 1.38 : satMed < 64 ? 1.3 : 1.14;
  const pivot = lumMed;
  for (let i = 0; i < count; i++) {
    const o = i * 4;
    if (pixels[o + 3] === 0) continue;
    const r0 = pixels[o];
    const g0 = pixels[o + 1];
    const b0 = pixels[o + 2];
    const sat0 = Math.max(r0, g0, b0) - Math.min(r0, g0, b0);
    if (
      isPaleCloud(r0, g0, b0) ||
      (sceneLum(r0, g0, b0) >= 205 && sat0 <= 24)
    ) {
      continue;
    }
    let r = expandAround(r0, pivot, gain);
    let g = expandAround(g0, pivot, gain);
    let b = expandAround(b0, pivot, gain);
    const peak = Math.max(r, g, b);
    if (peak > 236 && peak > pivot) {
      const scale = (236 - pivot) / (peak - pivot);
      r = pivot + (r - pivot) * scale;
      g = pivot + (g - pivot) * scale;
      b = pivot + (b - pivot) * scale;
    }
    const lum = (r + g + b) / 3;
    const boost = lum > 188 ? Math.min(satBoost, 1.06) : satBoost;
    r = lum + (r - lum) * boost;
    g = lum + (g - lum) * boost;
    b = lum + (b - lum) * boost;
    // A pixel that is already dark only gets brighter. Pushing it down
    // turns a forest into a black cut.
    if (sceneLum(r0, g0, b0) < 72) {
      r = Math.max(r, r0);
      g = Math.max(g, g0);
      b = Math.max(b, b0);
    }
    pixels[o] = clampByte(r);
    pixels[o + 1] = clampByte(g);
    pixels[o + 2] = clampByte(b);
  }
}

/** How hard to spread a flat pass. A uniform haze only needs a small gain. */
function hazeContrastGain(span: number): number {
  if (span <= 8) return 1.36;
  const target = Math.min(72, span + 28);
  return Math.min(1.62, Math.max(1.22, target / Math.max(span, 1)));
}

/** Spread a channel away from the middle, and ease off past the knee. */
function expandAround(value: number, pivot: number, gain: number): number {
  const delta = value - pivot;
  const knee = 40;
  const mag = Math.abs(delta);
  const sign = delta < 0 ? -1 : 1;
  if (mag <= knee) return pivot + delta * gain;
  return pivot + sign * (knee * gain + (mag - knee) * 0.9);
}

/**
 * Bright flat haze. A white tile and the pale green scrap a swath
 * leaves in a corner both match. Tan sand stays out: its channels
 * are further apart.
 */
function isPaleCloud(r: number, g: number, b: number): boolean {
  const lum = sceneLum(r, g, b);
  const sat = Math.max(r, g, b) - Math.min(r, g, b);
  const mn = Math.min(r, g, b);
  return lum >= 180 && sat <= 42 && mn >= 178;
}

/**
 * White cloud and the flat grey a filled day leaves behind.
 * Green forest is greener. A tan river is redder. Neither is cloud.
 */
function isFlatCloud(r: number, g: number, b: number): boolean {
  const lum = sceneLum(r, g, b);
  const sat = Math.max(r, g, b) - Math.min(r, g, b);
  const mn = Math.min(r, g, b);
  if (lum < 162 || sat > 32 || mn < 150) return false;
  if (r - g > 12 || g - r > 14) return false;
  return true;
}

/**
 * Cloud mask for one scene. Bright flat pixels are cloud, and so is the
 * grey middle of a bright tile. Null when the picture is too small to
 * judge, or when nothing in it is cloud. Callers that already have a mask
 * pass it on the layer instead.
 */
export function sceneCloudMask(
  pixels: Uint8ClampedArray,
  width: number,
  height: number
): Uint8Array | null {
  const count = width * height;
  if (width < 8 || height < 8 || pixels.length < count * 4) return null;
  const bright = new Uint8Array(count);
  let brightCount = 0;
  for (let i = 0; i < count; i++) {
    const o = i * 4;
    if (pixels[o + 3] === 0) continue;
    const r = pixels[o];
    const g = pixels[o + 1];
    const b = pixels[o + 2];
    const lum = sceneLum(r, g, b);
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    if (lum >= 190 && sat <= 32) {
      bright[i] = 1;
      brightCount++;
    }
  }
  if (brightCount < 8) return null;
  const mask = new Uint8Array(count);
  let any = false;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const i = row + x;
      const o = i * 4;
      if (pixels[o + 3] === 0) continue;
      let seen = 0;
      let hits = 0;
      for (let dy = -2; dy <= 2; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= height) continue;
        const yrow = yy * width;
        for (let dx = -2; dx <= 2; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= width) continue;
          seen++;
          if (bright[yrow + xx]) hits++;
        }
      }
      const r = pixels[o];
      const g = pixels[o + 1];
      const b = pixels[o + 2];
      const lum = sceneLum(r, g, b);
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      const inTile = seen > 0 && hits / seen >= 0.6 && lum >= 150 && sat <= 36;
      if (bright[i] || inTile) {
        mask[i] = 1;
        any = true;
      }
    }
  }
  return any ? mask : null;
}

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

/**
 * A straight jump that runs down the picture is a swath or a tile edge.
 * Shift the two sides toward each other across a short band so the line
 * fades. The middle of each pass stays as sharp as it was.
 */
function featherSwathBands(
  pixels: Uint8ClampedArray,
  width: number,
  height: number
): void {
  if (width < 96 || height < 96) return;
  const count = width * height;
  const lum = new Float32Array(count);
  const solid = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const o = i * 4;
    if (pixels[o + 3] < 128) continue;
    lum[i] = sceneLum(pixels[o], pixels[o + 1], pixels[o + 2]);
    solid[i] = 1;
  }
  const jump = 16;
  const radius = 16;
  featherAxis(pixels, solid, lum, width, height, true, jump, radius);
  featherAxis(pixels, solid, lum, width, height, false, jump, radius);
}

function featherAxis(
  pixels: Uint8ClampedArray,
  solid: Uint8Array,
  lum: Float32Array,
  width: number,
  height: number,
  vertical: boolean,
  jump: number,
  radius: number
): void {
  const along = vertical ? height : width;
  const across = vertical ? width : height;
  // A swath steps one way along most of its length. Texture jumps both
  // ways, so a scattered count would soften a clear photo.
  const minRun = Math.max(24, Math.floor(along * 0.4));
  const seams: number[] = [];
  for (let edge = 1; edge < across; edge++) {
    let up = 0;
    let down = 0;
    for (let t = 0; t < along; t++) {
      const i = vertical ? t * width + edge : edge * width + t;
      const j = vertical ? i - 1 : i - width;
      if (!solid[i] || !solid[j]) continue;
      // A lake shore is a long dark edge. It is not a swath cut.
      if (lum[i] <= SCENE_CUT_MAX || lum[j] <= SCENE_CUT_MAX) continue;
      const delta = lum[i] - lum[j];
      if (delta >= jump) up++;
      else if (-delta >= jump) down++;
    }
    if (Math.max(up, down) >= minRun) seams.push(edge);
  }
  let last = -radius * 2;
  for (const edge of seams) {
    if (edge - last < radius) continue;
    if (balanceSeam(pixels, solid, width, height, vertical, edge, radius)) {
      last = edge;
    }
  }
}

function balanceSeam(
  pixels: Uint8ClampedArray,
  solid: Uint8Array,
  width: number,
  height: number,
  vertical: boolean,
  edge: number,
  radius: number
): boolean {
  const along = vertical ? height : width;
  let lr = 0;
  let lg = 0;
  let lb = 0;
  let ln = 0;
  let rr = 0;
  let rg = 0;
  let rb = 0;
  let rn = 0;
  const step = Math.max(1, Math.floor(along / 400));
  for (let t = 0; t < along; t += step) {
    for (let d = 1; d <= radius; d++) {
      const leftAt = edge - d;
      const rightAt = edge + d - 1;
      const li = vertical ? t * width + leftAt : leftAt * width + t;
      const ri = vertical ? t * width + rightAt : rightAt * width + t;
      if (leftAt >= 0 && solid[li]) {
        const o = li * 4;
        if (sceneLum(pixels[o], pixels[o + 1], pixels[o + 2]) > SCENE_CUT_MAX) {
          lr += pixels[o];
          lg += pixels[o + 1];
          lb += pixels[o + 2];
          ln++;
        }
      }
      if (rightAt < (vertical ? width : height) && solid[ri]) {
        const o = ri * 4;
        if (sceneLum(pixels[o], pixels[o + 1], pixels[o + 2]) > SCENE_CUT_MAX) {
          rr += pixels[o];
          rg += pixels[o + 1];
          rb += pixels[o + 2];
          rn++;
        }
      }
    }
  }
  if (ln < 12 || rn < 12) return false;
  const dr = rr / rn - lr / ln;
  const dg = rg / rn - lg / ln;
  const db = rb / rn - lb / ln;
  if (Math.abs(dr) + Math.abs(dg) + Math.abs(db) < 18) return false;
  for (let t = 0; t < along; t++) {
    for (let d = 0; d < radius; d++) {
      const weight = ((radius - d) / radius) * 0.5;
      const leftAt = edge - 1 - d;
      const rightAt = edge + d;
      if (leftAt >= 0) {
        const i = vertical ? t * width + leftAt : leftAt * width + t;
        if (solid[i]) {
          const o = i * 4;
          if (
            sceneLum(pixels[o], pixels[o + 1], pixels[o + 2]) > SCENE_CUT_MAX
          ) {
            pixels[o] = clampByte(pixels[o] + dr * weight);
            pixels[o + 1] = clampByte(pixels[o + 1] + dg * weight);
            pixels[o + 2] = clampByte(pixels[o + 2] + db * weight);
          }
        }
      }
      const limit = vertical ? width : height;
      if (rightAt < limit) {
        const i = vertical ? t * width + rightAt : rightAt * width + t;
        if (solid[i]) {
          const o = i * 4;
          if (
            sceneLum(pixels[o], pixels[o + 1], pixels[o + 2]) > SCENE_CUT_MAX
          ) {
            pixels[o] = clampByte(pixels[o] - dr * weight);
            pixels[o + 1] = clampByte(pixels[o + 1] - dg * weight);
            pixels[o + 2] = clampByte(pixels[o + 2] - db * weight);
          }
        }
      }
    }
  }
  return true;
}

interface StraightSeam {
  vertical: boolean;
  /** Rise of the line along the long axis. dx/dy, or dy/dx when horizontal. */
  slope: number;
  /** Line position at the middle of the long axis. */
  offset: number;
  /** Right side minus left side, three channels per bin. */
  delta: Float32Array;
  score: number;
}

/**
 * A swath edge is often a few degrees off the pixel axes, so a column
 * scan never sees a long run. Find one straight brightness step that
 * keeps its sign for most of the picture, and pull the two sides
 * together across a short band. Each channel meets on its own, and the
 * shift fades to nothing a short distance from the line, so a river
 * that crosses it is not cut by a new edge.
 */
function balanceTiltedSeams(
  pixels: Uint8ClampedArray,
  width: number,
  height: number
): void {
  if (width < 96 || height < 96) return;
  const count = width * height;
  const lum = new Float32Array(count);
  const solid = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const o = i * 4;
    if (pixels[o + 3] < 128) continue;
    lum[i] = sceneLum(pixels[o], pixels[o + 1], pixels[o + 2]);
    solid[i] = 1;
  }
  // A lake is a narrow dark ribbon. Blending a line beside it paints
  // bands across the water. A dark filled swath covers much more of the row.
  let ribbonRows = 0;
  for (let y = 0; y < height; y++) {
    let dark = 0;
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (solid[i] && lum[i] <= 40) dark++;
    }
    if (dark >= 6 && dark <= width * 0.12) ribbonRows++;
  }
  if (ribbonRows > height * 0.18) return;
  const upright = findStraightSeam(pixels, lum, solid, width, height, true);
  const across = findStraightSeam(pixels, lum, solid, width, height, false);
  const seam =
    upright && across
      ? upright.score >= across.score
        ? upright
        : across
      : (upright ?? across);
  if (!seam) return;
  // Blend each pixel toward the two sides of the line, not by a single
  // delta. A global shift dug a dark line when the line sat a few pixels
  // off the real step.
  const radius = 48;
  const reach = 18;
  const src = new Uint8ClampedArray(pixels);
  const along = seam.vertical ? height : width;
  const span = seam.vertical ? width : height;
  const norm = Math.hypot(1, seam.slope);
  const leftSide = new Float32Array(along * 3);
  const rightSide = new Float32Array(along * 3);
  const haveSide = new Uint8Array(along);
  for (let t = 0; t < along; t++) {
    const lineAt = seam.offset + (t - (along - 1) / 2) * seam.slope;
    const leftAt = lineAt - reach;
    const rightAt = lineAt + reach;
    if (leftAt < 1 || rightAt >= span - 1) continue;
    const left = seam.vertical
      ? t * width + Math.round(leftAt)
      : Math.round(leftAt) * width + t;
    const right = seam.vertical
      ? t * width + Math.round(rightAt)
      : Math.round(rightAt) * width + t;
    if (!solid[left] || !solid[right]) continue;
    const lo = left * 4;
    const ro = right * 4;
    // A lake shore is a real edge. Pulling it toward the middle greys the water.
    if (
      sceneLum(src[lo], src[lo + 1], src[lo + 2]) <= SCENE_CUT_MAX ||
      sceneLum(src[ro], src[ro + 1], src[ro + 2]) <= SCENE_CUT_MAX ||
      isPaleCloud(src[lo], src[lo + 1], src[lo + 2]) ||
      isPaleCloud(src[ro], src[ro + 1], src[ro + 2])
    ) {
      continue;
    }
    haveSide[t] = 1;
    leftSide[t * 3] = src[lo];
    leftSide[t * 3 + 1] = src[lo + 1];
    leftSide[t * 3 + 2] = src[lo + 2];
    rightSide[t * 3] = src[ro];
    rightSide[t * 3 + 1] = src[ro + 1];
    rightSide[t * 3 + 2] = src[ro + 2];
  }
  // A shore or a canyon throws the side sample off the usual step.
  // Blending those rows paints horizontal bands across the water.
  const midLum: number[] = [];
  for (let t = 0; t < along; t++) {
    if (!haveSide[t]) continue;
    midLum.push(
      (leftSide[t * 3] +
        leftSide[t * 3 + 1] +
        leftSide[t * 3 + 2] +
        rightSide[t * 3] +
        rightSide[t * 3 + 1] +
        rightSide[t * 3 + 2]) /
        6
    );
  }
  midLum.sort((a, b) => a - b);
  const midMedian = midLum[Math.floor(midLum.length / 2)] ?? 0;
  for (let t = 0; t < along; t++) {
    if (!haveSide[t]) continue;
    const rowMid =
      (leftSide[t * 3] +
        leftSide[t * 3 + 1] +
        leftSide[t * 3 + 2] +
        rightSide[t * 3] +
        rightSide[t * 3 + 1] +
        rightSide[t * 3 + 2]) /
      6;
    if (Math.abs(rowMid - midMedian) > 10) continue;
    const lineAt = seam.offset + (t - (along - 1) / 2) * seam.slope;
    const midR = (leftSide[t * 3] + rightSide[t * 3]) / 2;
    const midG = (leftSide[t * 3 + 1] + rightSide[t * 3 + 1]) / 2;
    const midB = (leftSide[t * 3 + 2] + rightSide[t * 3 + 2]) / 2;
    const from = Math.max(0, Math.floor(lineAt - radius - 1));
    const to = Math.min(span - 1, Math.ceil(lineAt + radius + 1));
    for (let u = from; u <= to; u++) {
      const dist = (u - lineAt) / norm;
      const ad = Math.abs(dist);
      if (ad >= radius) continue;
      const x = seam.vertical ? u : t;
      const y = seam.vertical ? t : u;
      const i = y * width + x;
      if (!solid[i]) continue;
      const o = i * 4;
      if (isPaleCloud(src[o], src[o + 1], src[o + 2])) continue;
      if (sceneLum(src[o], src[o + 1], src[o + 2]) <= SCENE_CUT_MAX) continue;
      const weight = (1 - ad / radius) * 0.8;
      pixels[o] = clampByte(src[o] + (midR - src[o]) * weight);
      pixels[o + 1] = clampByte(src[o + 1] + (midG - src[o + 1]) * weight);
      pixels[o + 2] = clampByte(src[o + 2] + (midB - src[o + 2]) * weight);
    }
  }
}

function findStraightSeam(
  pixels: Uint8ClampedArray,
  lum: Float32Array,
  solid: Uint8Array,
  width: number,
  height: number,
  vertical: boolean
): StraightSeam | null {
  const along = vertical ? height : width;
  const across = vertical ? width : height;
  const step = Math.max(1, Math.floor(along / 140));
  const gap = 16;
  let bestScore = 0;
  let best: StraightSeam | null = null;
  for (let deg = -24; deg <= 24; deg += 1) {
    const slope = Math.tan((deg * Math.PI) / 180);
    const margin = Math.max(12, Math.floor(across * 0.08));
    const stride = Math.max(2, Math.floor(across / 160));
    for (let offset = margin; offset <= across - margin; offset += stride) {
      const samples: number[] = [];
      for (let t = 0; t < along; t += step) {
        const lineAt = offset + (t - (along - 1) / 2) * slope;
        const leftAt = lineAt - gap;
        const rightAt = lineAt + gap;
        if (leftAt < 1 || rightAt >= across - 1) continue;
        const li = vertical
          ? t * width + Math.round(leftAt)
          : Math.round(leftAt) * width + t;
        const ri = vertical
          ? t * width + Math.round(rightAt)
          : Math.round(rightAt) * width + t;
        if (!solid[li] || !solid[ri]) continue;
        // Dark water beside bright desert is a shore, not a swath cut.
        if (lum[li] <= SCENE_CUT_MAX || lum[ri] <= SCENE_CUT_MAX) continue;
        samples.push(lum[ri] - lum[li]);
      }
      const need = Math.floor((along / step) * 0.62);
      if (samples.length < need) continue;
      let sum = 0;
      for (const sample of samples) sum += sample;
      const mean = sum / samples.length;
      if (Math.abs(mean) < 7 || Math.abs(mean) > 70) continue;
      let agree = 0;
      for (const sample of samples) {
        if (sample * mean > 3) agree++;
      }
      const agreement = agree / samples.length;
      if (agreement < 0.64) continue;
      // A swath cut is already a step a few pixels off the line. Desert
      // and a lake shore can differ across 16 pixels and stay flat on the line.
      let nearSum = 0;
      let nearN = 0;
      for (let t = 0; t < along; t += step) {
        const lineAt = offset + (t - (along - 1) / 2) * slope;
        const leftAt = lineAt - 4;
        const rightAt = lineAt + 4;
        if (leftAt < 1 || rightAt >= across - 1) continue;
        const li = vertical
          ? t * width + Math.round(leftAt)
          : Math.round(leftAt) * width + t;
        const ri = vertical
          ? t * width + Math.round(rightAt)
          : Math.round(rightAt) * width + t;
        if (!solid[li] || !solid[ri]) continue;
        nearSum += lum[ri] - lum[li];
        nearN++;
      }
      if (nearN < need) continue;
      const nearMean = nearSum / nearN;
      if (nearMean * mean <= 0 || Math.abs(nearMean) < Math.abs(mean) * 0.6) {
        continue;
      }
      const score = Math.abs(mean) * agreement;
      // A straight cut and a line a few degrees off can score the same.
      // Keep the one closer to the pixel axes unless the other is clearly
      // stronger, so a vertical swath is not pulled onto a slant.
      const nearer =
        best !== null && Math.abs(slope) < Math.abs(best.slope) - 0.02;
      const closeEnough = score >= bestScore * 0.98;
      const clearlyBetter = score > bestScore * 1.02;
      if (best !== null && !clearlyBetter && !(closeEnough && nearer)) {
        continue;
      }
      bestScore = score;
      best = {
        vertical,
        slope,
        offset,
        delta: seamDeltas(
          pixels,
          solid,
          width,
          height,
          vertical,
          slope,
          offset
        ),
        score,
      };
    }
  }
  return best;
}

function seamDeltas(
  pixels: Uint8ClampedArray,
  solid: Uint8Array,
  width: number,
  height: number,
  vertical: boolean,
  slope: number,
  offset: number
): Float32Array {
  const along = vertical ? height : width;
  const across = vertical ? width : height;
  const bins = Math.max(4, Math.floor(along / 64));
  const binSize = along / bins;
  const sum = new Float32Array(bins * 3);
  const n = new Uint16Array(bins);
  for (let t = 0; t < along; t += 2) {
    const lineAt = offset + (t - (along - 1) / 2) * slope;
    const leftAt = lineAt - 16;
    const rightAt = lineAt + 16;
    if (leftAt < 1 || rightAt >= across - 1) continue;
    const li = vertical
      ? t * width + Math.round(leftAt)
      : Math.round(leftAt) * width + t;
    const ri = vertical
      ? t * width + Math.round(rightAt)
      : Math.round(rightAt) * width + t;
    if (!solid[li] || !solid[ri]) continue;
    const bin = Math.min(bins - 1, Math.floor(t / binSize));
    const lo = li * 4;
    const ro = ri * 4;
    sum[bin * 3] += pixels[ro] - pixels[lo];
    sum[bin * 3 + 1] += pixels[ro + 1] - pixels[lo + 1];
    sum[bin * 3 + 2] += pixels[ro + 2] - pixels[lo + 2];
    n[bin]++;
  }
  const raw = new Float32Array(bins * 3);
  const fallback = [0, 0, 0];
  let seen = 0;
  for (let i = 0; i < bins; i++) {
    if (n[i] < 4) continue;
    raw[i * 3] = sum[i * 3] / n[i];
    raw[i * 3 + 1] = sum[i * 3 + 1] / n[i];
    raw[i * 3 + 2] = sum[i * 3 + 2] / n[i];
    fallback[0] += raw[i * 3];
    fallback[1] += raw[i * 3 + 1];
    fallback[2] += raw[i * 3 + 2];
    seen++;
  }
  if (seen > 0) {
    fallback[0] /= seen;
    fallback[1] /= seen;
    fallback[2] /= seen;
  }
  for (let i = 0; i < bins; i++) {
    if (n[i] >= 4) continue;
    raw[i * 3] = fallback[0];
    raw[i * 3 + 1] = fallback[1];
    raw[i * 3 + 2] = fallback[2];
  }
  const smooth = new Float32Array(bins * 3);
  for (let i = 0; i < bins; i++) {
    const prev = Math.max(0, i - 1);
    const next = Math.min(bins - 1, i + 1);
    for (let c = 0; c < 3; c++) {
      smooth[i * 3 + c] =
        (raw[prev * 3 + c] + raw[i * 3 + c] * 2 + raw[next * 3 + c]) / 4;
    }
  }
  return smooth;
}

/**
 * A pale scrap left in a corner when no other day photographed that
 * spot. A cloud bank that fills more of the picture stays, and so does
 * a bright patch that does not touch the edge.
 */
function fillEdgeCloudScraps(
  pixels: Uint8ClampedArray,
  width: number,
  height: number
): void {
  if (width < 48 || height < 48) return;
  const count = width * height;
  const cloud = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const o = i * 4;
    // The rim fade has already lowered the border. A pale colour there
    // is still the scrap, so a low alpha does not hide it.
    if (pixels[o + 3] === 0) continue;
    if (isPaleCloud(pixels[o], pixels[o + 1], pixels[o + 2])) cloud[i] = 1;
  }
  const seen = new Uint8Array(count);
  const stack: number[] = [];
  const component: number[] = [];
  const limit = Math.floor(count * 0.05);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const start = y * width + x;
      if (!cloud[start] || seen[start]) continue;
      const onEdge = x < 4 || y < 4 || x >= width - 4 || y >= height - 4;
      if (!onEdge) continue;
      stack.length = 0;
      component.length = 0;
      stack.push(start);
      seen[start] = 1;
      while (stack.length > 0) {
        const i = stack.pop() as number;
        component.push(i);
        const cx = i % width;
        const cy = (i - cx) / width;
        const near = [i - 1, i + 1, i - width, i + width];
        for (const j of near) {
          if (j < 0 || j >= count || seen[j] || !cloud[j]) continue;
          const jx = j % width;
          const jy = (j - jx) / width;
          if (Math.abs(jx - cx) + Math.abs(jy - cy) !== 1) continue;
          seen[j] = 1;
          stack.push(j);
        }
      }
      if (component.length === 0 || component.length > limit) continue;
      const grown = growPaleFringe(pixels, component, width, height);
      paintScrapFromGround(pixels, cloud, grown, width, height);
    }
  }
}

/**
 * The white core of a corner scrap has a tan rim a few pixels wide.
 * Grow into that rim only, so the paint covers the scrap and not the
 * forest beside it.
 */
function growPaleFringe(
  pixels: Uint8ClampedArray,
  component: number[],
  width: number,
  height: number
): number[] {
  const count = width * height;
  const member = new Uint8Array(count);
  const dist = new Uint8Array(count);
  const grown = component.slice();
  const queue = component.slice();
  for (const i of component) member[i] = 1;
  const reach = 12;
  let head = 0;
  while (head < queue.length) {
    const i = queue[head++];
    if (dist[i] >= reach) continue;
    const cx = i % width;
    const cy = (i - cx) / width;
    const near = [i - 1, i + 1, i - width, i + width];
    for (const j of near) {
      if (j < 0 || j >= count || member[j]) continue;
      const jx = j % width;
      const jy = (j - jx) / width;
      if (Math.abs(jx - cx) + Math.abs(jy - cy) !== 1) continue;
      const o = j * 4;
      if (pixels[o + 3] === 0) continue;
      if (!isPaleFringe(pixels[o], pixels[o + 1], pixels[o + 2])) continue;
      member[j] = 1;
      dist[j] = dist[i] + 1;
      grown.push(j);
      queue.push(j);
    }
  }
  return grown;
}

/** Tan pixels hugging a white scrap. Green forest and bright sand stay out. */
function isPaleFringe(r: number, g: number, b: number): boolean {
  const lum = sceneLum(r, g, b);
  const sat = Math.max(r, g, b) - Math.min(r, g, b);
  // Sand is redder than the tan rim of a cloud scrap.
  return lum >= 150 && sat <= 60 && Math.min(r, g, b) >= 120 && r - g < 22;
}

function paintScrapFromGround(
  pixels: Uint8ClampedArray,
  cloud: Uint8Array,
  component: number[],
  width: number,
  height: number
): void {
  const count = width * height;
  const member = new Uint8Array(count);
  for (const i of component) member[i] = 1;
  let rs = 0;
  let gs = 0;
  let bs = 0;
  let n = 0;
  for (const i of component) {
    const x = i % width;
    const y = (i - x) / width;
    for (let dy = -18; dy <= 18; dy++) {
      const yy = y + dy;
      if (yy < 0 || yy >= height) continue;
      for (let dx = -18; dx <= 18; dx++) {
        const xx = x + dx;
        if (xx < 0 || xx >= width) continue;
        const j = yy * width + xx;
        if (member[j] || cloud[j]) continue;
        const o = j * 4;
        if (pixels[o + 3] < 128) continue;
        rs += pixels[o];
        gs += pixels[o + 1];
        bs += pixels[o + 2];
        n++;
      }
    }
  }
  if (n < 8) return;
  const r = Math.round(rs / n);
  const g = Math.round(gs / n);
  const b = Math.round(bs / n);
  for (const i of component) {
    const o = i * 4;
    pixels[o] = r;
    pixels[o + 1] = g;
    pixels[o + 2] = b;
    pixels[o + 3] = 255;
    cloud[i] = 0;
  }
}

/**
 * Ground the tone match should follow. Cloud, open water, and the black
 * cut are not the forest, so they do not pull the column and they stay
 * as drawn.
 */
function isCanopyPixel(r: number, g: number, b: number): boolean {
  if (isSceneWater(r, g, b) || isPaleCloud(r, g, b) || isFlatCloud(r, g, b)) {
    return false;
  }
  const lum = sceneLum(r, g, b);
  if (lum < 30 || lum > 188) return false;
  // A grey cloud fringe is not canopy. Letting it set the column
  // median, then stretching it, paints a hard coloured block.
  return Math.max(r, g, b) - Math.min(r, g, b) >= 16;
}

function histPercentile(
  hist: Uint16Array,
  offset: number,
  n: number,
  p: number
): number {
  const need = Math.max(1, Math.min(n, Math.round(p * n)));
  let seen = 0;
  for (let v = 0; v < 256; v++) {
    seen += hist[offset + v];
    if (seen >= need) return v;
  }
  return 0;
}

/**
 * Pull a straight brightness band into the sharper forest beside it.
 *
 * Two days of the same canopy rarely share a level. The filled day
 * sits as a dark strip, or as a faint step, down the picture. The
 * correction is the low frequency only: a river that is darker than
 * its own column stays darker. Cloud and water are left alone.
 * Only columns are leveled. A per-row shift paints horizontal stripes.
 */
function levelCanopyAxis(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  vertical: boolean,
  liftDetail = true
): void {
  const along = vertical ? width : height;
  const across = vertical ? height : width;
  if (along < 48 || across < 48) return;
  const hist = new Uint16Array(along * 256);
  const count = new Uint16Array(along);
  const step = across > 400 ? 2 : 1;
  const shiftBy = [
    new Float32Array(along),
    new Float32Array(along),
    new Float32Array(along),
  ];
  const medianBy = [
    new Float32Array(along),
    new Float32Array(along),
    new Float32Array(along),
  ];
  const validBy = [
    new Uint8Array(along),
    new Uint8Array(along),
    new Uint8Array(along),
  ];
  let greenSpread: Float32Array | null = null;
  let greenValid: Uint8Array | null = null;
  // Each channel meets the sharper side on its own, so a dark green
  // band does not keep a greener cast than the forest beside it.
  // Offsets are measured before any channel is written.
  for (let channel = 0; channel < 3; channel++) {
    hist.fill(0);
    count.fill(0);
    for (let t = 0; t < across; t += step) {
      for (let u = 0; u < along; u++) {
        const x = vertical ? u : t;
        const y = vertical ? t : u;
        const o = (y * width + x) * 4;
        if (pixels[o + 3] < 128) continue;
        if (!isCanopyPixel(pixels[o], pixels[o + 1], pixels[o + 2])) continue;
        const at = vertical ? u : t;
        hist[at * 256 + pixels[o + channel]]++;
        count[at]++;
      }
    }
    const minCount = Math.max(6, Math.floor(across / step / 12));
    const median = new Float32Array(along);
    const spread = new Float32Array(along);
    const valid = new Uint8Array(along);
    for (let i = 0; i < along; i++) {
      if (count[i] < minCount) continue;
      const base = i * 256;
      median[i] = histPercentile(hist, base, count[i], 0.5);
      spread[i] =
        histPercentile(hist, base, count[i], 0.75) -
        histPercentile(hist, base, count[i], 0.25);
      valid[i] = 1;
    }
    const smooth = smoothValid(median, valid, along, 10);
    medianBy[channel].set(median);
    validBy[channel].set(valid);
    if (channel === 1) {
      greenSpread = spread;
      greenValid = valid;
    }
    const target = sharperReference(smooth, spread, valid, along);
    if (target === null) continue;
    const into = shiftBy[channel];
    for (let u = 0; u < along; u++) {
      if (!valid[u]) continue;
      const shift = target - smooth[u];
      if (Math.abs(shift) < 3) continue;
      into[u] = Math.max(-42, Math.min(42, shift));
    }
  }
  // A filled day is flatter as well as darker. Matching the level
  // still leaves a straight step in detail. Stretch that flat column
  // toward the sharper side's spread.
  const gain =
    liftDetail && vertical && greenSpread && greenValid
      ? flatColumnGain(greenSpread, greenValid, along)
      : null;
  for (let t = 0; t < across; t++) {
    for (let u = 0; u < along; u++) {
      const dr = shiftBy[0][u];
      const dg = shiftBy[1][u];
      const db = shiftBy[2][u];
      const measured =
        validBy[0][u] === 1 && validBy[1][u] === 1 && validBy[2][u] === 1;
      const g = measured && gain ? gain[u] : 1;
      if (dr === 0 && dg === 0 && db === 0 && g === 1) continue;
      const x = vertical ? u : t;
      const y = vertical ? t : u;
      const o = (y * width + x) * 4;
      if (pixels[o + 3] < 128) continue;
      const r = pixels[o];
      const gg = pixels[o + 1];
      const b = pixels[o + 2];
      const sat = Math.max(r, gg, b) - Math.min(r, gg, b);
      if (
        isSceneWater(r, gg, b) ||
        isPaleCloud(r, gg, b) ||
        isFlatCloud(r, gg, b) ||
        sat <= 22
      ) {
        continue;
      }
      const lum = sceneLum(r, gg, b);
      if (lum < 18 || lum > 205) continue;
      const mr = medianBy[0][u];
      const mg = medianBy[1][u];
      const mb = medianBy[2][u];
      pixels[o] = clampByte(mr + dr + (r - mr) * g);
      pixels[o + 1] = clampByte(mg + dg + (gg - mg) * g);
      pixels[o + 2] = clampByte(mb + db + (b - mb) * g);
    }
  }
}

/**
 * How much to stretch a flat column so its canopy detail meets the
 * sharper day. A column that is already as varied as the forest stays
 * at 1, which leaves its pixels on the brightness match alone.
 */
function flatColumnGain(
  spread: Float32Array,
  valid: Uint8Array,
  length: number
): Float32Array {
  const gains = new Float32Array(length);
  gains.fill(1);
  const spreads: number[] = [];
  for (let i = 0; i < length; i++) {
    if (valid[i]) spreads.push(spread[i]);
  }
  if (spreads.length < 12) return gains;
  spreads.sort((a, b) => a - b);
  const sharp = spreads[Math.floor(spreads.length * 0.8)];
  if (sharp < 8) return gains;
  for (let i = 0; i < length; i++) {
    if (!valid[i]) continue;
    if (spread[i] >= sharp * 0.72) continue;
    gains[i] = Math.min(1.85, sharp / Math.max(spread[i], 3));
  }
  return gains;
}

/** Box smooth that ignores columns with no canopy. */
function smoothValid(
  src: Float32Array,
  valid: Uint8Array,
  length: number,
  radius: number
): Float32Array {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    if (!valid[i]) continue;
    let sum = 0;
    let n = 0;
    const from = Math.max(0, i - radius);
    const to = Math.min(length - 1, i + radius);
    for (let j = from; j <= to; j++) {
      if (!valid[j]) continue;
      sum += src[j];
      n++;
    }
    out[i] = n > 0 ? sum / n : src[i];
  }
  return out;
}

/**
 * The level the sharper side is already at. A flat filled swath has a
 * narrow spread, so it does not get to set the target. When the whole
 * picture is even, every column counts and the shift is zero.
 */
function sharperReference(
  median: Float32Array,
  spread: Float32Array,
  valid: Uint8Array,
  length: number
): number | null {
  const spreads: number[] = [];
  for (let i = 0; i < length; i++) {
    if (valid[i]) spreads.push(spread[i]);
  }
  if (spreads.length < 12) return null;
  spreads.sort((a, b) => a - b);
  // The top third of the spread. A flat filled swath is wider than the
  // sharp day and must not set the level the picture is pulled toward.
  const gate = spreads[Math.floor(spreads.length * 0.68)];
  const picked: number[] = [];
  for (let i = 0; i < length; i++) {
    if (!valid[i]) continue;
    if (spread[i] + 0.5 < gate) continue;
    picked.push(median[i]);
  }
  if (picked.length < 8) return null;
  picked.sort((a, b) => a - b);
  return picked[Math.floor(picked.length / 2)];
}

/**
 * Paint the passes together. The least cloudy real pixel wins. A cloud
 * mask, when the scene has one, outranks a bright colour. A black cut and
 * a dark tile seam are dropped, thin gaps are borrowed from the ground
 * beside them, and a straight swath fades so the days read as one photo.
 * Anything still empty stays transparent. Pass `width` for that cleanup.
 * Without it, each pixel is only ranked, which is what the small tests use.
 * `report` counts cloud pixels a later pass replaced with ground.
 */
export function compositeScene(
  layers: readonly SceneLayerPixels[],
  width = 0,
  report?: CloudFillReport
): Uint8ClampedArray {
  const pixelCount =
    layers.length > 0 ? Math.floor(layers[0].pixels.length / 4) : 0;
  const height = width > 0 ? Math.floor(pixelCount / width) : 0;
  const spatial = width > 1 && height > 1 && width * height === pixelCount;
  const prepared = spatial
    ? layers.map((layer) => {
        const pixels = scrubScenePass(layer.pixels, width, height);
        return {
          ...layer,
          pixels,
          derived: sceneCloudMask(pixels, width, height),
        };
      })
    : layers.map((layer) => ({ ...layer, derived: null as Uint8Array | null }));
  const out = new Uint8ClampedArray(pixelCount * 4);
  const rank = new Float32Array(pixelCount);
  const winner = new Uint16Array(pixelCount);
  const replaced = report ? new Uint32Array(prepared.length) : null;
  winner.fill(65535);
  for (let pass = 0; pass < prepared.length; pass++) {
    const bonus = Math.min(1, Math.max(0, prepared[pass].clear)) * 0.002;
    const pixels = prepared[pass].pixels;
    const given = prepared[pass].cloud;
    const derived = prepared[pass].derived;
    for (let i = 0; i < pixelCount; i++) {
      const o = i * 4;
      const r = pixels[o];
      const g = pixels[o + 1];
      const b = pixels[o + 2];
      if (spatial) {
        if (pixels[o + 3] === 0) continue;
      } else if (isSceneNoData(r, g, b)) continue;
      const masked =
        (given !== undefined && i < given.length && given[i] === 1) ||
        (derived !== null && derived[i] === 1);
      const lum = sceneLum(r, g, b);
      const water = isSceneWater(r, g, b);
      const quality =
        (water
          ? 1
          : masked
            ? sceneClarity(Math.max(lum, SCENE_HAZE_MIN))
            : sceneClarity(lum)) + bonus;
      // A few levels of brightness is noise. Replacing on that flickers
      // the winner and the seam blend would soften the whole photo.
      const haveGround = rank[i] >= 1;
      const ground = quality >= 1;
      if (haveGround && ground && quality < rank[i] + 0.08) continue;
      if (quality <= rank[i]) continue;
      const wasCloud = rank[i] > 0 && rank[i] < 1;
      if (wasCloud && ground && pass > 0 && replaced) replaced[pass]++;
      rank[i] = quality;
      winner[i] = pass;
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = b;
      out[o + 3] = 255;
    }
  }
  if (report) {
    report.pass = -1;
    report.pixels = 0;
    if (replaced) {
      for (let pass = 1; pass < replaced.length; pass++) {
        if (replaced[pass] > report.pixels) {
          report.pixels = replaced[pass];
          report.pass = pass;
        }
      }
    }
  }
  if (!spatial) return out;
  fillThinHoles(out, winner, width, height);
  blendSeams(out, winner, width, height);
  blendCloudSeams(out, width, height);
  cleanOuterFringe(out, width, height);
  softenSceneEdge(out, width, height);
  featherOuterRim(out, width, height);
  stretchTrueColor(out);
  // Before the axis feather, so a wide step is pulled together and the
  // feather only has to soften what is left.
  balanceTiltedSeams(out, width, height);
  featherSwathBands(out, width, height);
  // Columns only. A per-row match, and the same match in short
  // horizontal strips, paints light and dark bands across the forest.
  levelCanopyAxis(out, width, height, true);
  // After the rim fade, so a corner scrap stays opaque and the base
  // cloud does not show through the fade.
  fillEdgeCloudScraps(out, width, height);
  // A filled cloud often ends in a straight grey edge. Soften that
  // line so it fades into the forest.
  featherCloudFill(out, width, height);
  return out;
}

/** Keep only cloud patches wide enough to be a filled cloud, not pale ground. */
function largeCloudBlobs(
  cloud: Uint8Array,
  width: number,
  height: number
): Uint8Array | null {
  const count = width * height;
  const kept = new Uint8Array(count);
  const seen = new Uint8Array(count);
  const minArea = Math.max(64, Math.round(count * 0.004));
  const stack: number[] = [];
  let any = false;
  for (let start = 0; start < count; start++) {
    if (cloud[start] === 0 || seen[start] === 1) continue;
    stack.length = 0;
    stack.push(start);
    seen[start] = 1;
    const blob: number[] = [];
    while (stack.length > 0) {
      const i = stack.pop() ?? 0;
      blob.push(i);
      const x = i % width;
      const y = (i - x) / width;
      const tryPush = (j: number): void => {
        if (cloud[j] === 0 || seen[j] === 1) return;
        seen[j] = 1;
        stack.push(j);
      };
      if (x > 0) tryPush(i - 1);
      if (x + 1 < width) tryPush(i + 1);
      if (y > 0) tryPush(i - width);
      if (y + 1 < height) tryPush(i + width);
    }
    if (blob.length < minArea) continue;
    any = true;
    for (const i of blob) kept[i] = 1;
  }
  return any ? kept : null;
}

/**
 * Fade the edge of a grey or white cloud into the forest beside it.
 * The middle of the cloud stays as it is. A hard rectangle reads as a
 * cutout; a short ramp does not.
 */
function featherCloudFill(
  pixels: Uint8ClampedArray,
  width: number,
  height: number
): void {
  if (width < 48 || height < 48) return;
  const count = width * height;
  const cloud = new Uint8Array(count);
  let clouds = 0;
  for (let i = 0; i < count; i++) {
    const o = i * 4;
    if (pixels[o + 3] < 128) continue;
    if (!isFlatCloud(pixels[o], pixels[o + 1], pixels[o + 2])) continue;
    cloud[i] = 1;
    clouds++;
  }
  if (clouds < 24 || clouds > count * 0.45) return;
  // Pale desert can match the flat-cloud test in small patches. A real
  // cloud fill is a wide blob. Softening every small patch blurs the photo.
  const kept = largeCloudBlobs(cloud, width, height);
  if (!kept) return;
  cloud.set(kept);
  const reach = Math.max(8, Math.round(Math.min(width, height) * 0.03));
  const dist = new Uint16Array(count);
  dist.fill(65535);
  const queue: number[] = [];
  const opaque = (i: number): boolean => pixels[i * 4 + 3] >= 128;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const i = row + x;
      if (!opaque(i)) continue;
      const here = cloud[i] === 1;
      let edge = false;
      if (x > 0 && opaque(i - 1) && cloud[i - 1] !== (here ? 1 : 0)) {
        edge = true;
      } else if (
        x + 1 < width &&
        opaque(i + 1) &&
        cloud[i + 1] !== (here ? 1 : 0)
      ) {
        edge = true;
      } else if (
        y > 0 &&
        opaque(i - width) &&
        cloud[i - width] !== (here ? 1 : 0)
      ) {
        edge = true;
      } else if (
        y + 1 < height &&
        opaque(i + width) &&
        cloud[i + width] !== (here ? 1 : 0)
      ) {
        edge = true;
      }
      if (!edge) continue;
      dist[i] = 0;
      queue.push(i);
    }
  }
  if (queue.length === 0) return;
  let head = 0;
  while (head < queue.length) {
    const i = queue[head++];
    const next = dist[i] + 1;
    if (next > reach) continue;
    const x = i % width;
    const stepTo = (j: number): void => {
      if (!opaque(j) || dist[j] <= next) return;
      dist[j] = next;
      queue.push(j);
    };
    if (x > 0) stepTo(i - 1);
    if (x + 1 < width) stepTo(i + 1);
    if (i >= width) stepTo(i - width);
    if (i + width < count) stepTo(i + width);
  }
  const radius = Math.max(4, Math.round(reach * 0.45));
  const red = new Float32Array(count);
  const green = new Float32Array(count);
  const blue = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const o = i * 4;
    red[i] = pixels[o];
    green[i] = pixels[o + 1];
    blue[i] = pixels[o + 2];
  }
  const redBlur = boxBlur(red, width, height, radius);
  const greenBlur = boxBlur(green, width, height, radius);
  const blueBlur = boxBlur(blue, width, height, radius);
  for (let i = 0; i < count; i++) {
    const d = dist[i];
    if (d > reach) continue;
    const t = 1 - d / reach;
    const weight = Math.pow(t, 0.7) * 0.9;
    const o = i * 4;
    pixels[o] = clampByte(pixels[o] * (1 - weight) + redBlur[i] * weight);
    pixels[o + 1] = clampByte(
      pixels[o + 1] * (1 - weight) + greenBlur[i] * weight
    );
    pixels[o + 2] = clampByte(
      pixels[o + 2] * (1 - weight) + blueBlur[i] * weight
    );
  }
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

function plainDay(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const month = match ? PLAIN_MONTHS[Number(match[2]) - 1] : undefined;
  if (match && month) return `${Number(match[3])} ${month} ${match[1]}`;
  return date;
}

/**
 * The line under the day. Names the other day when its ground replaced
 * cloud, and still says so when some cloud is left.
 */
export function closeUpCloudNote(
  filledDate: string | null,
  stillCloudy: boolean
): string | null {
  if (filledDate) {
    const day = plainDay(filledDate);
    return stillCloudy
      ? `Cloud filled from ${day}. Some cloud is still in the picture.`
      : `Cloud filled from ${day}.`;
  }
  if (stillCloudy) return "Cloud or no photo for part of this area on this day";
  return null;
}

/** Chip line for the day the close-up shows. Later passes only fill holes. */
export function plainMosaicStatus(passes: readonly ScenePass[]): string {
  if (passes.length === 0) return "No clear photo for this month";
  return plainSceneStatus({
    layer: passes[0].layer,
    date: passes[0].date,
    score: 1,
  });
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
    const cut = sceneBorderCut(pixels, SCENE_THUMB, SCENE_THUMB);
    const shade = new Uint8Array(SCENE_THUMB * SCENE_THUMB);
    const mask = new Uint8Array(shade.length);
    let photo = 0;
    let clear = 0;
    for (let i = 0; i < shade.length; i++) {
      if (cut[i]) continue;
      const o = i * 4;
      const r = pixels[o];
      const g = pixels[o + 1];
      const b = pixels[o + 2];
      const lum = sceneLum(r, g, b);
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
  gridSize: number,
  onPartial?: (fill: SceneFill) => void
): Promise<{ days: DayCoverage[]; union: number; clearWithinPhoto: number }> {
  const days: DayCoverage[] = [];
  let next = 0;
  let finished = 0;
  const cells = SCENE_THUMB * SCENE_THUMB;
  const best = new Uint16Array(cells);
  let filled = false;
  let reportPartial = onPartial;

  function tally(): { photo: number; clear: number } {
    let photo = 0;
    let clear = 0;
    for (let i = 0; i < cells; i++) {
      const value = best[i];
      if (value === 0) continue;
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
        const partial = reportPartial ? scenePartialFill(day) : null;
        if (reportPartial && partial) {
          reportPartial(partial);
          // One usable day is enough to start the photo. Later days still
          // fill cloud holes after that first picture is on the globe.
          reportPartial = undefined;
        }
      }
      const stats = tally();
      if (
        sceneCloudSettled({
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
  signal?: AbortSignal,
  onPartial?: (fill: SceneFill) => void
): Promise<SceneFill | null> {
  const order = monthProbeOrder(ym);
  const grid = candidateDates(ym).length;
  const sentinel = await probeLayer(
    SCENE_LAYERS[0],
    bounds,
    order,
    signal,
    grid,
    onPartial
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
      grid,
      onPartial
    );
    days = days.concat(landsat.days);
  }
  const picked = withCloudDonor(
    days,
    leadWithClearDay(days, selectMosaic(days))
  );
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
