import {
  gibsTime,
  gibsWmsUrl,
  type LayerConfig,
  type YearMonth,
  type GibsImageOptions,
} from "../lib/timeline";
import { LEGENDS } from "../lib/legend";
import { inversionStops } from "../lib/rainInversion";
import {
  areaWeight,
  buildColormapLut,
  invertColormap,
  invertColormapEntries,
  latLonToPixel,
  medianValid,
  normalizeLon,
  weightedMeanValid,
  weightedValidFraction,
  gridPoints,
  regionGridDimensions,
  regionGridSize,
  type Rgb,
} from "../lib/probe";
import type { ColormapEntry } from "../lib/colormap";
import {
  regionAround,
  allocateBoundsPartWidths,
  gibsRegionUrl,
  splitBoundsAtAntimeridian,
  type Bounds,
} from "../lib/imagery";
import { sampleHistoryRegionInWorker } from "./historyRegionClient";
import {
  fetchHistoryImage,
  HISTORY_ATTEMPT_MS,
  HISTORY_CONCURRENCY,
  HISTORY_RATE_LIMIT_WAIT_MS,
  HISTORY_RETRY_WAIT_MS,
  HISTORY_SERIES_MIN,
  historyRegionImageSize,
  historySampleOrder,
  historyTakeawayOrder,
} from "../lib/historyPace";
import {
  fetchBlob,
  HttpError,
  isAbortError,
  isDefinitiveStatus,
} from "../lib/net";
import {
  classifyProbeLoadFailure,
  type ProbeMonthLoadFailure,
} from "../lib/probeRetrievalFailure";
import { isSweNoDataColor } from "../lib/sweNoData";
import type { LayerId } from "../lib/timeline";
import {
  geometryBounds,
  geometrySamplingPlan,
  type GeometrySamplingStrategy,
  type GeoGeometry,
} from "../lib/geojson";

/**
 * Fetches one GIBS monthly preview per month and samples it at a lat/lon,
 * inverting the layer's colormap into an approximate 0..1 value (see
 * lib/probe.ts for the math and the "approximate" caveat).
 *
 * Two sampling modes:
 *  - "point": the 3×3 pixel block around the location, median of the valid
 *    inversions — robust to JPEG ringing and coastline mixing.
 *  - "area": an 8×8 geographic grid over a ~1° box centred on the location,
 *    mean of the valid inversions — the region statistic (drought over a
 *    district, not a field).
 *
 * The image size matches GlobeTextureManager's preview size exactly, so every
 * month the user has scrubbed past is already in the browser's HTTP cache —
 * a probe over recent years typically costs no network at all.
 */

export type ProbeMode = "point" | "area" | "region";

/** One opaque RGBA sample read straight from the rendered GIBS image. */
export interface RenderedPixel {
  r: number;
  g: number;
  b: number;
  a: number;
}

/** An image pixel to sample plus the geographic area weight it represents. */
interface WeightedPixel {
  x: number;
  y: number;
  weight: number;
}

/** A sampled series plus, per month, how much of the sampled area held data. */
export interface SampleResult {
  values: (number | null)[];
  /** Area-weighted share of valid samples per month (0..1; 0 for a month
   * whose image failed to load) — coverage honesty for the CSV's
   * valid_fraction column. */
  validFractions: number[];
  /** How many months produced no value because their image never arrived —
   * offline, timed out, a 5xx, or a body that failed to decode. A month the
   * source *declined* is excluded: that absence is the record, not a failure.
   * Consumers use it to keep an unreachable server from being reported as the
   * product's answer. See lib/probeRetrievalFailure.ts. */
  transportFailureMonths: number;
  /** The same judgement as `transportFailureMonths`, kept month-aligned so a
   * consumer can ask about one particular month rather than the series. The
   * place cards need this: they lead with a single month, and a count of one
   * across a two-month pair cannot say whether that month is the missing one.
   * True only for a transport failure — a declined month stays false. */
  transportFailureByMonth: boolean[];
  /** Dimensions of the rendered GIBS image actually sampled. These describe
   * the source imagery, not a ground-resolution measurement. */
  sourceImageDimensions: { width: number; height: number };
  /** Present for a drawn rectangular region. Records the adaptive geographic
   * grid and its mapping onto rendered source pixels for reproducibility. */
  regionSampling?: {
    latitudeGridSize: number;
    longitudeGridSize: number;
    candidatePointCount: number;
    sourcePixelCount: number;
  };
  /** Present for exact Polygon/MultiPolygon samples. It records the geometry
   * mask and image-pixel budget, not a ground-resolution measurement. */
  geometrySampling?: {
    gridSize: number;
    candidatePointCount: number;
    interiorPointCount: number;
    polygonComponentCount: number;
    sampledComponentCount: number;
    retainedPointCount: number;
    sourcePixelCount: number;
    pointLimitApplied: boolean;
  };
  /** Present for searched-boundary sampling so consumers do not present a
   * single in-boundary fallback pixel as a regional mean. */
  geometrySamplingStrategy?: GeometrySamplingStrategy;
}

/** Ground span of the area-mode box, in degrees of latitude. */
export const AREA_SPAN_DEG = 1.0;
const AREA_GRID = 8;

export interface SampleOptions {
  mode?: "point" | "area";
  signal?: AbortSignal;
  /** Called as months complete (done counts monotonically to total). */
  onProgress?: (done: number, total: number) => void;
  /**
   * Called with each month's value as it lands (index into the months array),
   * so the chart can fill in progressively.
   */
  onValue?: (
    index: number,
    value: number | null,
    validFraction?: number,
    loadFailed?: boolean
  ) => void;
  /**
   * Observes the raw colours read for a month, in the same pixel order the
   * inversion saw them, indexed like `onValue`.
   *
   * The inversion is lossy in one direction that matters: every colour it
   * cannot match — an open-ended ramp cap, ocean, cloud, an unpublished month
   * — collapses to the same `null`, so `validFraction` alone cannot say which
   * of those a missing sample was. A caller that needs to tell them apart
   * classifies the colours itself (see lib/gldasRampSaturation). Supplying
   * this is the only thing that makes the sampler retain them, so callers that
   * do not ask pay neither the allocation nor any behaviour change.
   */
  onSampledColors?: (index: number, colors: readonly Rgb[]) => void;
  /**
   * Boundary samples only: the share of the footprint that must carry a value
   * before a month's mean is reported (default 0.25). A caller that screens
   * coverage itself, relative to the place's own land share, passes less.
   */
  minValidFraction?: number;
}

type ColorInverter = (rgb: Rgb) => number | null;

interface ImageSource {
  image: CanvasImageSource;
  close: () => void;
}

/**
 * Read the requested source pixels and always release the decoded imagery.
 * Canvas operations can fail (for example after a WebGL/browser context
 * reset); keeping the bitmap alive in that path leaks one full regional or
 * global image for every affected month.
 */
export function readSourcePixels(
  source: ImageSource,
  pixels: WeightedPixel[],
  ctx: CanvasRenderingContext2D
): Uint8ClampedArray {
  try {
    ctx.clearRect(0, 0, pixels.length, 1);
    for (let i = 0; i < pixels.length; i++) {
      ctx.drawImage(source.image, pixels[i].x, pixels[i].y, 1, 1, i, 0, 1, 1);
    }
    return ctx.getImageData(0, 0, pixels.length, 1).data;
  } finally {
    source.close();
  }
}

export class ProbeSampler {
  constructor(
    private readonly imageSize: Required<
      Pick<GibsImageOptions, "width" | "height">
    > = { width: 1024, height: 512 },
    private readonly concurrency = 8
  ) {}

  /** The box area mode averages over, for provenance and the panel caption. */
  areaBounds(lat: number, lon: number): Bounds {
    return regionAround(lat, lon, AREA_SPAN_DEG);
  }

  /**
   * Read the rendered pixels a point probe would sample, without inverting them
   * through a colormap. Class-coded layers publish discrete palette colours
   * rather than a gradient, so decoding belongs to that layer's palette and not
   * to lib/probe's numeric inversion.
   *
   * PNG is requested explicitly: the default JPEG blends neighbouring class
   * colours, which would turn exact palette entries into unmatchable ones.
   */
  async sampleRenderedPixels(
    layer: LayerConfig,
    ym: YearMonth,
    lat: number,
    lon: number,
    options: { mode?: "point" | "area"; signal?: AbortSignal } = {}
  ): Promise<RenderedPixel[]> {
    return this.readRenderedPixels(
      layer,
      ym,
      this.pixelsFor(options.mode ?? "point", lat, lon),
      options.signal
    );
  }

  /**
   * Read the rendered pixels covering a drawn region, without inverting them
   * through a colormap. Uses the same adaptive geographic grid and pixel dedup
   * as {@link sampleRegion}, so a class composition and a numeric region mean
   * describe the same sampled pixels and the reported grid is reproducible.
   *
   * Dedup matters more here than for a mean: on the coarse global preview many
   * grid points collapse onto one source pixel, and counting that pixel once
   * per grid point would inflate its class's share of the sample.
   */
  async sampleRenderedRegionPixels(
    layer: LayerConfig,
    ym: YearMonth,
    bounds: Bounds,
    options: { signal?: AbortSignal } = {}
  ): Promise<{
    pixels: RenderedPixel[];
    sampling: NonNullable<SampleResult["regionSampling"]>;
  }> {
    const grid = regionGridDimensions(bounds);
    const points = gridPoints(bounds, grid.latitude, grid.longitude);
    const sourcePixels = this.dedupedPixels(points);
    const pixels = await this.readRenderedPixels(
      layer,
      ym,
      sourcePixels,
      options.signal
    );
    return {
      pixels,
      sampling: {
        latitudeGridSize: grid.latitude,
        longitudeGridSize: grid.longitude,
        candidatePointCount: points.length,
        sourcePixelCount: sourcePixels.length,
      },
    };
  }

  /** Fetch one PNG month and read the given source pixels out of it. */
  private async readRenderedPixels(
    layer: LayerConfig,
    ym: YearMonth,
    pixels: WeightedPixel[],
    signal?: AbortSignal
  ): Promise<RenderedPixel[]> {
    const canvas = document.createElement("canvas");
    canvas.width = pixels.length;
    canvas.height = 1;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("RoamingEye: 2d canvas context unavailable");

    const blob = await fetchBlob(
      gibsWmsUrl(layer, ym, { ...this.imageSize, format: "image/png" }),
      { signal, retries: 1 }
    );
    const image = await createImageBitmap(blob);
    for (let i = 0; i < pixels.length; i++) {
      ctx.drawImage(image, pixels[i].x, pixels[i].y, 1, 1, i, 0, 1, 1);
    }
    image.close();

    const { data } = ctx.getImageData(0, 0, pixels.length, 1);
    const out: RenderedPixel[] = [];
    for (let i = 0; i < pixels.length; i++) {
      out.push({
        r: data[i * 4],
        g: data[i * 4 + 1],
        b: data[i * 4 + 2],
        a: data[i * 4 + 3],
      });
    }
    return out;
  }

  /**
   * Sample a layer at (lat, lon) across the given months. Resolves with one
   * value (or null = no data) per month, in order. Rejects on abort.
   */
  async sample(
    layer: LayerConfig,
    months: YearMonth[],
    lat: number,
    lon: number,
    options: SampleOptions = {}
  ): Promise<SampleResult> {
    const { mode = "point", signal, onProgress, onValue } = options;
    // Median for a tight pixel block; cos(lat) area-weighted mean with a
    // lower validity bar for a geographic grid (a coastal region box is
    // still a valid region).
    const combine =
      mode === "point"
        ? (inversions: (number | null)[]) => medianValid(inversions)
        : (inversions: (number | null)[], weights: number[]) =>
            weightedMeanValid(inversions, weights);
    return this.run(
      layer,
      months,
      this.pixelsFor(mode, lat, lon),
      combine,
      this.legendInverter(layer),
      { signal, onProgress, onValue }
    );
  }

  /**
   * Sample a layer's mean over an arbitrary drawn region across the given
   * months — the flagship "drawn study region" statistic. Same colormap
   * inversion and caveats as the point probe; the grid resolution adapts to
   * the box size (see lib/probe.regionGridSize).
   */
  async sampleRegion(
    layer: LayerConfig,
    months: YearMonth[],
    bounds: Bounds,
    options: Omit<SampleOptions, "mode"> = {}
  ): Promise<SampleResult> {
    const grid = regionGridDimensions(bounds);
    const points = gridPoints(bounds, grid.latitude, grid.longitude);
    // A full-Earth preview is hundreds of kilobytes and starts in the year
    // 2000, so the drawn line sat near 2014 while later years were still
    // queued. A small picture of the box itself is enough for the grid.
    // The latest month comes first, then the years the change line compares.
    const regionSize = historyRegionImageSize(grid.latitude, grid.longitude);
    const pixels = this.dedupedPixels(points, bounds, regionSize);
    const parts = splitBoundsAtAntimeridian(bounds);
    if (
      months.length >= HISTORY_SERIES_MIN &&
      parts.length === 1 &&
      typeof Worker !== "undefined" &&
      options.onSampledColors === undefined
    ) {
      let workerDelivered = false;
      try {
        const workerResult = await this.runRegionHistoryWorker(
          layer,
          months,
          parts[0]?.bounds ?? bounds,
          pixels,
          regionSize,
          {
            ...options,
            onValue: (index, value, validFraction, loadFailed) => {
              workerDelivered = true;
              options.onValue?.(index, value, validFraction, loadFailed);
            },
          }
        );
        return {
          ...workerResult,
          regionSampling: {
            latitudeGridSize: grid.latitude,
            longitudeGridSize: grid.longitude,
            candidatePointCount: points.length,
            sourcePixelCount: pixels.length,
          },
        };
      } catch (err) {
        if (options.signal?.aborted || isAbortError(err)) throw err;
        // A worker that already named months must not start the same
        // reads again. A worker that could not decode falls back.
        if (workerDelivered) throw err;
        // The main thread can still read the months if the worker cannot start.
      }
    }
    const result = await this.run(
      layer,
      months,
      pixels,
      (inversions, weights) => weightedMeanValid(inversions, weights),
      this.legendInverter(layer),
      options,
      bounds,
      undefined,
      regionSize,
      months.length >= HISTORY_SERIES_MIN,
      months.length >= HISTORY_SERIES_MIN
    );
    return {
      ...result,
      regionSampling: {
        latitudeGridSize: grid.latitude,
        longitudeGridSize: grid.longitude,
        candidatePointCount: points.length,
        sourcePixelCount: pixels.length,
      },
    };
  }

  /**
   * Sample only cells that fall inside a searched place's Polygon or
   * MultiPolygon. The source image is requested for the place's own bounds,
   * avoiding the coarse full-globe pixel grid used by ordinary point probes.
   */
  async sampleGeometry(
    layer: LayerConfig,
    months: YearMonth[],
    geometry: GeoGeometry,
    fallback: { lat: number; lon: number },
    options: Omit<SampleOptions, "mode"> = {}
  ): Promise<SampleResult> {
    const sampling = this.geometrySampling(geometry, fallback);
    const result = await this.run(
      layer,
      months,
      sampling.pixels,
      (inversions, weights) =>
        weightedMeanValid(inversions, weights, options.minValidFraction),
      this.legendInverter(layer),
      options,
      sampling.bounds,
      sampling.strategy,
      undefined,
      months.length >= HISTORY_SERIES_MIN
    );
    return { ...result, geometrySampling: sampling.provenance };
  }

  /**
   * Sample a searched place using GIBS's published colormap values rather
   * than the UI legend approximation. The returned values are in the source
   * product's units after `factor` (for example precipitation in mm/day).
   *
   * `maxInversionDistance` overrides the app-wide no-data threshold for a
   * layer whose ramp runs too close to its own no-data colour to be separated
   * by the default (see lib/sstNoData.ts and lib/vegetationIndexNoData.ts).
   * Omitted, behaviour is unchanged.
   */
  async sampleGeometryPhysical(
    layer: LayerConfig,
    months: YearMonth[],
    geometry: GeoGeometry,
    fallback: { lat: number; lon: number },
    entries: ColormapEntry[],
    factor: number,
    options: Omit<SampleOptions, "mode"> & {
      maxInversionDistance?: number;
    } = {}
  ): Promise<SampleResult> {
    const sampling = this.geometrySampling(geometry, fallback);
    const invert: ColorInverter = (rgb) => {
      const value = invertColormapEntries(
        rgb,
        entries,
        options.maxInversionDistance
      );
      return value === null ? null : value * factor;
    };
    const result = await this.run(
      layer,
      months,
      sampling.pixels,
      (inversions, weights) =>
        weightedMeanValid(inversions, weights, options.minValidFraction),
      invert,
      options,
      sampling.bounds,
      sampling.strategy
    );
    return { ...result, geometrySampling: sampling.provenance };
  }

  /**
   * Convert the exact-boundary plan to source pixels once. Interior grid
   * cells are preferred, refining a sparse mask within bounded budgets. When
   * even the refined mask holds no cell centre, the search coordinate itself
   * is admitted only if it lies inside the exact boundary, and the sample is
   * labelled "boundary-point" so consumers never present it as a regional
   * mean.
   */
  private geometrySampling(
    geometry: GeoGeometry,
    fallback: { lat: number; lon: number }
  ): {
    bounds: Bounds;
    pixels: WeightedPixel[];
    strategy: GeometrySamplingStrategy;
    provenance: NonNullable<SampleResult["geometrySampling"]>;
  } {
    const bounds = geometryBounds(geometry);
    if (!bounds)
      throw new Error("RoamingEye: place has no sampleable boundary");
    const plan = geometrySamplingPlan(geometry, regionGridSize(bounds));
    if (!plan) throw new Error("RoamingEye: place has no sampleable boundary");
    if (plan.points.length > 0) {
      const pixels = this.dedupedPixels(plan.points, bounds);
      return {
        bounds,
        pixels,
        strategy: plan.strategy,
        provenance: {
          gridSize: plan.gridSize,
          candidatePointCount: plan.candidatePointCount,
          interiorPointCount: plan.interiorPointCount,
          polygonComponentCount: plan.polygonComponentCount,
          sampledComponentCount: plan.sampledComponentCount,
          retainedPointCount: plan.points.length,
          sourcePixelCount: pixels.length,
          pointLimitApplied: plan.pointLimitApplied,
        },
      };
    }
    const pointPlan = geometrySamplingPlan(
      geometry,
      regionGridSize(bounds),
      fallback
    );
    if (!pointPlan)
      throw new Error(
        "RoamingEye: place boundary has no interior cells at bounded sampling resolution"
      );
    const pixels = this.dedupedPixels(pointPlan.points, bounds);
    return {
      bounds,
      pixels,
      strategy: "boundary-point",
      provenance: {
        gridSize: plan.gridSize,
        candidatePointCount: plan.candidatePointCount,
        interiorPointCount: plan.interiorPointCount,
        polygonComponentCount: plan.polygonComponentCount,
        sampledComponentCount: plan.sampledComponentCount,
        retainedPointCount: pointPlan.points.length,
        sourcePixelCount: pixels.length,
        pointLimitApplied: plan.pointLimitApplied,
      },
    };
  }

  private legendInverter(layer: LayerConfig): ColorInverter {
    const lut = this.legendLut(layer);
    return (rgb) => invertColormap(rgb, lut);
  }

  private legendLut(layer: LayerConfig): Rgb[] {
    const spec = LEGENDS[layer.id as LayerId];
    if (spec.kind === "classes") {
      throw new Error(
        `RoamingEye: layer "${layer.id}" is categorical - nothing to sample`
      );
    }
    return buildColormapLut(inversionStops(layer.id, spec.stops));
  }

  private async runRegionHistoryWorker(
    layer: LayerConfig,
    months: YearMonth[],
    bounds: Bounds,
    pixels: WeightedPixel[],
    regionSize: { width: number; height: number },
    options: Omit<SampleOptions, "mode">
  ): Promise<SampleResult> {
    const { signal, onProgress, onValue } = options;
    const values: (number | null)[] = new Array(months.length).fill(null);
    const validFractions: number[] = new Array(months.length).fill(0);
    let transportFailureMonths = 0;
    const transportFailureByMonth: boolean[] = new Array(months.length).fill(
      false
    );
    const order = historyTakeawayOrder(months);
    const jobs = order.map((index) => {
      const month = months[index];
      const time = layer.static ? null : gibsTime(layer, month);
      return {
        index,
        url: gibsRegionUrl(layer.wmsLayer, bounds, time, regionSize),
      };
    });
    let done = 0;
    await sampleHistoryRegionInWorker({
      jobs,
      pixels,
      lut: this.legendLut(layer),
      snowWater: layer.id === "swe",
      concurrency: HISTORY_CONCURRENCY,
      signal,
      onValue: (result) => {
        values[result.index] = result.value;
        validFractions[result.index] = result.validFraction;
        if (result.loadFailure === "transport-failed") {
          transportFailureMonths++;
          transportFailureByMonth[result.index] = true;
        }
        done++;
        onValue?.(
          result.index,
          result.value,
          result.validFraction,
          result.loadFailure === "transport-failed"
        );
        onProgress?.(done, months.length);
      },
    });
    if (signal?.aborted) throw new DOMException("aborted", "AbortError");
    return {
      values,
      validFractions,
      transportFailureMonths,
      transportFailureByMonth,
      sourceImageDimensions: { ...regionSize },
    };
  }

  private async run(
    layer: LayerConfig,
    months: YearMonth[],
    pixels: WeightedPixel[],
    combine: (
      inversions: (number | null)[],
      weights: number[]
    ) => number | null,
    invert: ColorInverter,
    options: Omit<SampleOptions, "mode">,
    regionBounds?: Bounds,
    geometrySamplingStrategy?: GeometrySamplingStrategy,
    regionSize?: { width: number; height: number },
    /** Drawn history: newest year first, a short retry, and a capped worker count. */
    history = false,
    /** Drawn region: latest month, then the years the change line compares. */
    takeawayOrder = false
  ): Promise<SampleResult> {
    const { signal, onProgress, onValue, onSampledColors } = options;
    const values: (number | null)[] = new Array(months.length).fill(null);
    const validFractions: number[] = new Array(months.length).fill(0);
    let transportFailureMonths = 0;
    const transportFailureByMonth: boolean[] = new Array(months.length).fill(
      false
    );
    const imageSize = regionSize ?? this.imageSize;
    if (months.length === 0) {
      return {
        values,
        validFractions,
        transportFailureMonths,
        transportFailureByMonth,
        sourceImageDimensions: { ...imageSize },
      };
    }
    const canvas = document.createElement("canvas");
    canvas.width = pixels.length;
    canvas.height = 1;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("RoamingEye: 2d canvas context unavailable");

    let done = 0;
    let cursor = 0;
    const order = takeawayOrder
      ? historyTakeawayOrder(months)
      : history || months.length >= HISTORY_SERIES_MIN
        ? historySampleOrder(months)
        : months.map((_, index) => index);
    // Six workers only for a drawn history sample, which pauses prefetch.
    // A point probe keeps this.concurrency and leaves the preview running.
    const workerCount = Math.min(
      history ? HISTORY_CONCURRENCY : this.concurrency,
      months.length
    );
    const load = (url: string): Promise<Blob> =>
      history
        ? fetchHistoryImage(
            url,
            signal,
            () =>
              fetchBlob(url, {
                signal,
                retries: 0,
                timeoutMs: HISTORY_ATTEMPT_MS,
                priority: "high",
              }),
            {
              isAborted: (err) => Boolean(signal?.aborted) || isAbortError(err),
              isDefinitive: (err) =>
                err instanceof HttpError && isDefinitiveStatus(err.status),
              retryDelay: (err) =>
                err instanceof HttpError && err.status === 429
                  ? HISTORY_RATE_LIMIT_WAIT_MS
                  : HISTORY_RETRY_WAIT_MS,
            }
          )
        : fetchBlob(url, { signal, retries: 1 });

    const worker = async (): Promise<void> => {
      while (cursor < order.length) {
        if (signal?.aborted) throw new DOMException("aborted", "AbortError");
        const index = order[cursor++];
        const month = await this.sampleMonth(
          layer,
          months[index],
          pixels,
          invert,
          ctx,
          combine,
          signal,
          regionBounds,
          onSampledColors !== undefined,
          load,
          imageSize
        );
        values[index] = month.value;
        validFractions[index] = month.validFraction;
        if (month.loadFailure === "transport-failed") {
          transportFailureMonths++;
          transportFailureByMonth[index] = true;
        }
        done++;
        onValue?.(
          index,
          values[index],
          validFractions[index],
          transportFailureByMonth[index] === true
        );
        // A month whose imagery failed to load read no colours at all, which
        // is not the same as reading colours that carried no value; the
        // observer is left uncalled rather than handed an empty footprint.
        if (month.colors) onSampledColors?.(index, month.colors);
        onProgress?.(done, months.length);
      }
    };

    await Promise.all(Array.from({ length: workerCount }, worker));
    return {
      values,
      validFractions,
      transportFailureMonths,
      transportFailureByMonth,
      sourceImageDimensions: { ...imageSize },
      geometrySamplingStrategy,
    };
  }

  /** The set of source pixels a mode reads (deduped for coarse images). */
  private pixelsFor(
    mode: "point" | "area",
    lat: number,
    lon: number
  ): WeightedPixel[] {
    const { width, height } = this.imageSize;
    if (mode === "point") {
      return pointProbePixels(lat, lon, width, height);
    }
    return this.dedupedPixels(gridPoints(this.areaBounds(lat, lon), AREA_GRID));
  }

  /**
   * Geographic grid points → unique image pixels. On coarse images several
   * grid points collapse onto one pixel; that pixel then carries their summed
   * cos(lat) area weight, so the dedup never distorts the region statistic.
   */
  private dedupedPixels(
    points: { lat: number; lon: number }[],
    bounds?: Bounds,
    size?: { width: number; height: number }
  ): WeightedPixel[] {
    const { width, height } = size ?? this.imageSize;
    const byPixel = new Map<string, WeightedPixel>();
    for (const p of points) {
      const px = bounds
        ? latLonToRegionPixel(p.lat, p.lon, bounds, width, height)
        : latLonToPixel(p.lat, p.lon, width, height);
      const key = `${px.x}:${px.y}`;
      const existing = byPixel.get(key);
      if (existing) existing.weight += areaWeight(p.lat);
      else byPixel.set(key, { ...px, weight: areaWeight(p.lat) });
    }
    return [...byPixel.values()];
  }

  private async sampleMonth(
    layer: LayerConfig,
    ym: YearMonth,
    pixels: WeightedPixel[],
    invert: ColorInverter,
    ctx: CanvasRenderingContext2D,
    combine: (
      inversions: (number | null)[],
      weights: number[]
    ) => number | null,
    signal?: AbortSignal,
    regionBounds?: Bounds,
    collectColors = false,
    load?: (url: string) => Promise<Blob>,
    imageSize?: { width: number; height: number }
  ): Promise<{
    value: number | null;
    validFraction: number;
    colors?: Rgb[];
    /** Set only when the month's image never loaded, saying which kind of
     * absence produced the null. */
    loadFailure?: ProbeMonthLoadFailure;
  }> {
    let source: ImageSource;
    try {
      source = regionBounds
        ? await this.loadRegionSource(
            layer,
            ym,
            regionBounds,
            signal,
            load,
            imageSize
          )
        : await this.loadGlobalSource(layer, ym, signal, load);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") throw err;
      // A month the source *declined* is a gap in the chart, not a failure.
      // Anything else — offline, a timeout, a 5xx, a body that never decoded —
      // is a failure, and returning it as an indistinguishable null let the
      // panel report an unreachable server as the product's own answer. See
      // lib/probeRetrievalFailure.ts.
      return {
        value: null,
        validFraction: 0,
        loadFailure: classifyProbeLoadFailure(err),
      };
    }

    // Copy each source pixel into a 1-px-tall strip and read it in one call.
    const data = readSourcePixels(source, pixels, ctx);

    const inversions: (number | null)[] = [];
    const colors: Rgb[] | undefined = collectColors ? [] : undefined;
    for (let i = 0; i < pixels.length; i++) {
      const rgb = {
        r: data[i * 4],
        g: data[i * 4 + 1],
        b: data[i * 4 + 2],
      };
      colors?.push(rgb);
      // Snow water no-data is transparent in the live PNG, and a flag grey
      // can sit near the 120 mm white. Either one is no value, not 0 mm.
      const sweMissing =
        layer.id === "swe" && (data[i * 4 + 3] === 0 || isSweNoDataColor(rgb));
      inversions.push(sweMissing ? null : invert(rgb));
    }
    // Coverage alongside the statistic: the (area-weighted) share of the
    // sampled grid that held data — combine-independent, so point mode's
    // unit weights reduce it to a plain count share.
    return {
      value: combine(
        inversions,
        pixels.map((p) => p.weight)
      ),
      validFraction: weightedValidFraction(
        inversions,
        pixels.map((p) => p.weight)
      ),
      colors,
    };
  }

  private async loadGlobalSource(
    layer: LayerConfig,
    ym: YearMonth,
    signal?: AbortSignal,
    load?: (url: string) => Promise<Blob>
  ): Promise<ImageSource> {
    const url = gibsWmsUrl(layer, ym, this.imageSize);
    const blob = await (
      load ?? ((target: string) => fetchBlob(target, { signal, retries: 1 }))
    )(url);
    const image = await createImageBitmap(blob);
    return { image, close: () => image.close() };
  }

  private async loadRegionSource(
    layer: LayerConfig,
    ym: YearMonth,
    bounds: Bounds,
    signal?: AbortSignal,
    load?: (url: string) => Promise<Blob>,
    imageSize?: { width: number; height: number }
  ): Promise<ImageSource> {
    const size = imageSize ?? this.imageSize;
    const time = layer.static ? null : gibsTime(layer, ym);
    const fetchImage =
      load ?? ((url: string) => fetchBlob(url, { signal, retries: 1 }));
    const parts = splitBoundsAtAntimeridian(bounds);
    if (parts.length === 1) {
      const blob = await fetchImage(
        gibsRegionUrl(layer.wmsLayer, parts[0].bounds, time, size)
      );
      const image = await createImageBitmap(blob);
      return { image, close: () => image.close() };
    }

    const widths = allocateBoundsPartWidths(parts, size.width);
    const bitmapResults = await Promise.allSettled(
      parts.map(async (part, index) => {
        const blob = await fetchImage(
          gibsRegionUrl(layer.wmsLayer, part.bounds, time, {
            width: widths[index],
            height: size.height,
          })
        );
        return createImageBitmap(blob);
      })
    );
    const failed = bitmapResults.find(
      (result): result is PromiseRejectedResult => result.status === "rejected"
    );
    if (failed) {
      for (const result of bitmapResults) {
        if (result.status === "fulfilled") result.value.close();
      }
      throw failed.reason;
    }
    const bitmaps = bitmapResults.flatMap((result) =>
      result.status === "fulfilled" ? [result.value] : []
    );
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      for (const image of bitmaps) image.close();
      throw new Error("RoamingEye: 2d canvas context unavailable");
    }
    let x = 0;
    for (let i = 0; i < bitmaps.length; i++) {
      ctx.drawImage(bitmaps[i], x, 0, widths[i], size.height);
      bitmaps[i].close();
      x += widths[i];
    }
    return { image: canvas, close: () => undefined };
  }
}

/**
 * Source pixels for the point probe's 3×3 neighbourhood. Equirectangular
 * imagery is periodic in longitude, so columns wrap across the antimeridian.
 * Latitude is not periodic: rows clamp at the poles and duplicate pixels are
 * removed. This keeps every drawImage source coordinate in bounds instead of
 * turning edge samples into transparent no-data pixels.
 */
/**
 * The 3 x 3 source-pixel block around a centre pixel. Longitude wraps, so a
 * probe on the antimeridian keeps a complete neighbourhood instead of a
 * clipped one; latitude clamps and the block dedupes at the poles.
 */
export function globalPointBlockPixels(
  center: { x: number; y: number },
  width: number,
  height: number
): { x: number; y: number }[] {
  const pixels = new Map<string, { x: number; y: number }>();
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const x = (((center.x + dx) % width) + width) % width;
      const y = Math.min(height - 1, Math.max(0, center.y + dy));
      pixels.set(`${x}:${y}`, { x, y });
    }
  }
  return [...pixels.values()];
}

export function pointProbePixels(
  lat: number,
  lon: number,
  width: number,
  height: number
): WeightedPixel[] {
  const center = {
    x: Math.min(
      width - 1,
      Math.floor(((normalizeLon(lon) + 180) / 360) * width)
    ),
    y: Math.min(
      height - 1,
      Math.max(0, Math.floor(((90 - lat) / 180) * height))
    ),
  };
  return globalPointBlockPixels(center, width, height).map((pixel) => ({
    ...pixel,
    weight: 1,
  }));
}

function lonInBoundsFrame(lon: number, bounds: Bounds): number {
  const center = (bounds.west + bounds.east) / 2;
  let framed = normalizeLon(lon);
  while (framed - center > 180) framed -= 360;
  while (framed - center < -180) framed += 360;
  return framed;
}

export function latLonToRegionPixel(
  lat: number,
  lon: number,
  bounds: Bounds,
  width: number,
  height: number
): { x: number; y: number } {
  const framedLon = lonInBoundsFrame(lon, bounds);
  const x = ((framedLon - bounds.west) / (bounds.east - bounds.west)) * width;
  const y = ((bounds.north - lat) / (bounds.north - bounds.south)) * height;
  return {
    // Regional probes read one pixel at a time, so unlike the global point
    // probe they do not need a one-pixel inset for a 3x3 neighbourhood.
    // Keeping the full raster domain preserves samples that legitimately map
    // to a requested region's outermost row or column.
    x: Math.min(width - 1, Math.max(0, Math.floor(x))),
    y: Math.min(height - 1, Math.max(0, Math.floor(y))),
  };
}
