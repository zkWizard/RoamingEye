/**
 * GIBS colormap metadata: the machine-readable documents GIBS renders tiles
 * with (colormaps/v1.3/<doc>.xml), which map every ramp color to its source
 * data value and units. Parsing them is how PROBE_SCALES' physical ranges
 * were derived: and how the weekly contract test re-derives them, so an
 * upstream palette re-render fails loudly instead of silently mis-scaling
 * every probe (see contract/probe-scales.contract.test.ts).
 *
 * Format notes, learned from the live documents:
 *  - A document holds several <ColorMap> sections (No Data + the data ramp).
 *    Family documents (MODIS_Land_Surface_Temp) express ColorMapEntry
 *    sourceValue in raw DNs while the *continuous Legend* speaks physical
 *    units: so the ramp is read from the Legend's tooltip ranges.
 *  - The ramp's end entries are open catch-alls ("< 200.0", "≥ 350.0") with
 *    no width; they don't match the "lo – hi" tooltip shape and are skipped.
 *  - GLDAS documents print scientific notation ("1.0e-05 – 2.0e-05").
 */

export interface ColormapRamp {
  /** Units declared on the data ColorMap section ("K", "°C", "kg/m²"…). */
  units: string;
  /** Ordered finite value bins of the continuous legend ramp. */
  bins: { lo: number; hi: number }[];
}

/** A continuous-legend entry: the RGB GIBS renders, and the value it means. */
export interface ColormapEntry {
  rgb: { r: number; g: number; b: number };
  /** Midpoint of the entry's value range, in the colormap's own units. */
  value: number;
}

/**
 * Pair every continuous-legend entry's RGB with its value (range midpoint) :
 * the ground truth for "what does this color mean", used to validate the
 * probe's inversion end to end (see the inversion-validation contract) and, in
 * the place panel, to decode rendered pixels through GIBS's own ramp rather
 * than our display legend. Open end-cap entries ("< 200", "≥ 350") carry no
 * finite range and are skipped.
 *
 * A tooltip whose two edges print **equal** ("222 – 222") is kept. That is not
 * a malformed or empty bin: it is a bin narrower than the precision GIBS chose
 * to print the tooltip at. MERRA-2 2 m air temperature is the live case: its
 * ramp steps 0.5 K but the tooltips are rounded to whole kelvin, so 90 of the
 * 180 ramp entries collapse to a zero-width printed range. Reading those as
 * unusable discarded half the authoritative colormap: the place panel's lookup
 * held only the surviving 90 colours and resolved each dropped colour to its
 * nearest survivor: measured at exactly 0.5 K away for all 90 (zero-mean
 * across the ramp, so a wide regional mean largely cancels it, but a single
 * pixel or a place rendered in one colour keeps the full 0.5 K), and the
 * inversion validation measured 90 colours rather than the ramp's 180. The
 * midpoint of a zero-width printed range is simply that value, so the pair is
 * recoverable exactly. Only `hi < lo`: a genuinely inverted range: is
 * rejected.
 *
 * Deliberately *not* mirrored in `parseColormap` below: these two answer
 * different questions. An entry answers "what value is this colour?", which a
 * zero-width printed range still names; a bin answers "how is the ramp laid out
 * in value space?", which a zero-width printed range carries no information
 * about and would distort in `linearityDeviation`.
 */
export function parseColormapEntries(xml: string): ColormapEntry[] {
  const legend = /<Legend type="continuous"[\s\S]*?<\/Legend>/.exec(xml)?.[0];
  if (!legend) return [];
  const entries: ColormapEntry[] = [];
  const num = "-?[\\d.]+(?:e[+-]?\\d+)?";
  for (const tag of legend.match(/<LegendEntry\b[^>]*\/?>/g) ?? []) {
    const rgbM = /rgb="(\d+),(\d+),(\d+)"/.exec(tag);
    const rangeM = new RegExp(
      `tooltip="\\s*(${num})\\s*[–—-]\\s*(${num})\\s*"`
    ).exec(tag);
    if (!rgbM || !rangeM) continue;
    const lo = Number(rangeM[1]);
    const hi = Number(rangeM[2]);
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi < lo) continue;
    entries.push({
      rgb: { r: +rgbM[1], g: +rgbM[2], b: +rgbM[3] },
      value: (lo + hi) / 2,
    });
  }
  return entries;
}

/**
 * Layer id → colormap document name for the layers whose probe scale is
 * calibrated from GIBS metadata. NOT always the layer identifier: LST and
 * SST use family-wide colormaps (verified against each layer's
 * ows:Metadata colormap link in the live WMTS capabilities).
 */
export const COLORMAP_DOCS = {
  ndvi: "MODIS_L3_NDVI",
  lst: "MODIS_Land_Surface_Temp",
  airtemp: "MERRA2_2m_Air_Temperature_Monthly",
  sst: "MODIS_Sea_Surface_Temperature",
  precip: "GPM_Precipitation_Rate",
  soil: "GLDAS_Underground_Soil_Moisture_Monthly",
  aerosol: "MERRA2_Total_Aerosol_Optical_Thickness_550nm_Extinction_Monthly",
} as const;

export type CalibratedLayerId = keyof typeof COLORMAP_DOCS;

export function colormapUrl(doc: string): string {
  return `https://gibs.earthdata.nasa.gov/colormaps/v1.3/${doc}.xml`;
}

/**
 * Unit conversions applied between GIBS's stored ramp and the scale the
 * probe reports, where scientific convention differs from storage.
 * Rain is already mm/hr on the GPM ramp, so it has no entry. Everything
 * here is reported in GIBS's own units.
 */
export const SCALE_CONVERSIONS: Partial<
  Record<CalibratedLayerId, { factor: number; unit: string }>
> = {};

/** Parse a GIBS colormap document into its physical ramp. */
export function parseColormap(xml: string): ColormapRamp {
  const units = /<ColorMap[^>]*units="([^"]*)"/.exec(xml)?.[1].trim() ?? "";
  const legend = /<Legend type="continuous"[\s\S]*?<\/Legend>/.exec(xml)?.[0];
  if (!legend) return { units, bins: [] };
  const bins: ColormapRamp["bins"] = [];
  const num = "(-?[\\d.]+(?:e[+-]?\\d+)?)";
  const range = new RegExp(`tooltip="\\s*${num}\\s*[–—-]\\s*${num}\\s*"`, "g");
  for (const m of legend.matchAll(range)) {
    const lo = Number(m[1]);
    const hi = Number(m[2]);
    if (Number.isFinite(lo) && Number.isFinite(hi) && hi > lo) {
      bins.push({ lo, hi });
    }
  }
  return { units, bins };
}

/**
 * How far a ramp deviates from linear-in-value: the max difference between
 * each bin edge's uniform position (index/count) and its value position
 * ((edge − min)/span), as a fraction of the span. 0 = perfectly uniform.
 * The probe's linear position→value mapping is only honest when this is
 * small; the contract test enforces the ceiling below.
 */
export function linearityDeviation(bins: ColormapRamp["bins"]): number {
  if (bins.length === 0) return Infinity;
  const min = bins[0].lo;
  const span = bins[bins.length - 1].hi - min;
  if (span <= 0) return Infinity;
  let worst = 0;
  for (let i = 0; i < bins.length; i++) {
    const uniform = (i + 1) / bins.length;
    const value = (bins[i].hi - min) / span;
    worst = Math.max(worst, Math.abs(uniform - value));
  }
  return worst;
}

/**
 * The ceiling on linearityDeviation for a calibrated layer whose legend does
 * not itself encode the ramp's value spacing. Live values at derivation time
 * (2026-07-09): 0% everywhere except SST's 0.16%, an order of magnitude of
 * headroom. Rain is the exception this ceiling was written to catch: the
 * GPM ramp is logarithmic (linear deviation about 0.55) and the probe maps
 * it with `ProbeScale.log`. The contract pins that log shape instead of
 * applying this ceiling.
 *
 * NDVI is calibrated and still sits above this ceiling (0.129). Its legend
 * stops are placed on MODIS_L3_NDVI's value fractions, so the uneven bins
 * are not what a reader or the probe inherits. The probe-scale contract pins
 * that deviation instead of applying this ceiling. See vegetationIndexRamp.
 */
export const MAX_LINEARITY_DEVIATION = 0.02;
