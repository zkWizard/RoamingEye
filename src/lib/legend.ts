import { LAYERS, type LayerId } from "./timeline";
import {
  DEPTH_CLASS_COLORS,
  MAGNITUDE_SIZE_BUCKETS,
  SEISMICITY_OVERLAY_POPULATION,
} from "./earthquakes";
import {
  ERUPTION_CLASS_COLORS,
  ERUPTION_CLASS_LABELS,
  VOLCANO_OVERLAY_POPULATION,
} from "./volcanoes";
import { PROBE_SCALES, formatProbeValue, scaleValue } from "./probe";
import { IGBP_LAND_COVER_CLASSES } from "./landCover";
import { IGBP_RENDERED_PALETTE } from "./landCoverPalette";
import { landCoverLegendNote } from "./landCoverLegendNote";
import { vegetationIndexLegendNote } from "./vegetationIndexRenderedRange";

/**
 * Legend model: what the colors on the globe mean, per data layer.
 *
 * Pure, render-free data + helpers (see legend.test.ts). The gradients
 * approximate the GIBS colormaps the imagery is served with: close enough to
 * read the globe, without fetching NASA's colormap XML at runtime.
 */

/** One color stop along the legend bar. `at` is a 0..1 position. */
export interface LegendStop {
  color: string;
  at: number;
}

/** Continuous layers: a gradient bar with min/max end labels. */
export interface GradientLegendSpec {
  kind?: "gradient";
  /** What the scale measures, in plain words. */
  measures: string;
  /** Label under the low end of the bar. */
  minLabel: string;
  /** Label under the high end of the bar. */
  maxLabel: string;
  /**
   * One plain sentence shown with the bar. The numbers and end labels stay
   * for a precise reading. This is the sentence a new visitor can use
   * without knowing the unit.
   */
  reading?: string;
  /** Gradient stops, sorted by `at`, spanning 0 → 1. */
  stops: LegendStop[];
  /** Optional guardrail shown with the legend when colors need interpretation. */
  interpretationNote?: string;
}

/** Categorical layers (e.g. land cover): named class swatches, no gradient. */
export interface ClassLegendSpec {
  kind: "classes";
  measures: string;
  classes: { color: string; label: string }[];
  interpretationNote?: string;
}

export type LegendSpec = GradientLegendSpec | ClassLegendSpec;

/**
 * Wildfire stories use a steeper opacity curve so thinner smoke shows.
 * The colours are the same ramp, so yellow is still a light haze and brown
 * is still the thick end. The numbers on the bar do not change.
 */
export const AEROSOL_SMOKE_STORY_READING =
  "Clear air shows the land and ocean. Light smoke shows in this story too. Yellow is light smoke. Brown is thick smoke.";

export const LEGENDS: Record<LayerId, LegendSpec> = {
  ndvi: {
    measures: "How green the plants are",
    minLabel: "Bare",
    maxLabel: "Lush",
    reading: "Darker green is where plants are thriving.",
    interpretationNote: vegetationIndexLegendNote("ndvi"),
    // Sampled from GIBS's own MODIS_L3_NDVI colormap: the document its WMTS
    // capabilities ties to MODIS_Terra_L3_NDVI_Monthly: rather than drawn by
    // hand, so the probe inverts rendered pixels through the ramp NASA
    // actually draws. Two features of that ramp drive the stop placement:
    //   * It is near-white at low NDVI and only reaches brown around 0.28,
    //     then jumps abruptly to yellow-green. The 0.28→0.30 pair carries
    //     that discontinuity; a smooth ramp through it would misread the
    //     sparse-vegetation end entirely.
    //   * Its darkest greens run to within 24 RGB units of black. Because
    //     GIBS serves undrawn pixels as black in JPEG tiles, anchoring the
    //     top stop there would make open ocean read as maximum greenness.
    //     The top stop therefore stops at the NDVI-0.905 hue, 72 units from
    //     black, which clears NO_DATA_DISTANCE (60) with margin.
    stops: [
      { color: "#f1ecec", at: 0 }, // sparse / bare: GIBS's near-white low end
      { color: "#9d7c5f", at: 0.28 }, // brown, just below the ramp's hue jump
      { color: "#a7cc4b", at: 0.3 }, // yellow-green, just above it
      { color: "#126e01", at: 0.7 },
      { color: "#004800", at: 1 }, // dense canopy, held clear of black
    ],
  },
  evi: {
    measures: "How dense the plant cover is",
    minLabel: "Sparse",
    maxLabel: "Dense",
    reading: "Darker green means lusher vegetation.",
    interpretationNote: vegetationIndexLegendNote("evi"),
    stops: [
      { color: "#a97c50", at: 0 },
      { color: "#d9c38a", at: 0.25 },
      { color: "#c7d96a", at: 0.5 },
      { color: "#4c9c38", at: 0.75 },
      { color: "#125e12", at: 1 },
    ],
  },
  snow: {
    measures: "How much of the land is snow",
    minLabel: "0%",
    maxLabel: "100%",
    reading: "Yellow is a little snow. Red is full cover.",
    interpretationNote:
      "GIBS renders this layer in 20-point bands below 81%, and draws no colour at all for 0%: so snow-free ground and an unobserved pixel look the same. Cloud, night, water and fill are drawn as flag colours, not snow amounts.",
    // GIBS renders these tiles with the MODIS_NDSI_Snow_Cover colormap: a
    // *discrete* ramp (yellow → red), not the blue → white one a snow layer
    // invites. Each stop below is a colour published in that document, at the
    // position of the percent it stands for, so the bar the user reads and the
    // LUT the probe inverts both describe the imagery on the globe. See
    // lib/snowCoverRamp.ts for the audit and the weekly contract check.
    stops: [
      { color: "#f0f080", at: 0 }, // 1%: 0% is transparent, never drawn
      { color: "#f0f093", at: 0.2 }, // 20%, top of the first band
      { color: "#f0d280", at: 0.21 }, // 21%
      { color: "#f0d293", at: 0.4 }, // 40%
      { color: "#f0b480", at: 0.41 }, // 41%
      { color: "#f0b493", at: 0.6 }, // 60%
      { color: "#f09680", at: 0.61 }, // 61%
      { color: "#f09693", at: 0.8 }, // 80%
      { color: "#f07880", at: 0.81 }, // 81%: finely resolved above here
      { color: "#f08585", at: 0.99 }, // 99%
      { color: "#ff0000", at: 1 }, // 100%: a colour of its own
    ],
  },
  swe: {
    measures: "How much water the snow holds, in 25 km squares",
    minLabel: "0 mm",
    maxLabel: "120 mm or more",
    reading:
      "Purple is a thin snowpack. White is 120 mm of water in the snow, or more.",
    interpretationNote:
      "0 mm is no snow or no retrieval, and the map draws no colour for it. Values from 120 mm to 240 mm share the top white. This is a 25 km microwave retrieval, not a close-up snow map. Land, ice, water, and missing-data flags are no value, not 0 mm.",
    // Sampled from the live GIBS AMSR_Snow_Water_Equivalent colormap
    // (2026-12-26). Stops sit on the published hue corners, with positions
    // as millimetres over 120 so the bar matches the probe scale. The first
    // drawn colour is 1 mm; 0 mm is transparent.
    stops: [
      { color: "#b700c3", at: 0 }, // 1 mm, first drawn colour
      { color: "#0000ff", at: 21 / 120 }, // 21 mm, blue
      { color: "#00ffff", at: 40 / 120 }, // 40 mm, cyan
      { color: "#00aa00", at: 61 / 120 }, // 61 mm, green
      { color: "#ffff00", at: 80 / 120 }, // 80 mm, yellow
      { color: "#c00000", at: 101 / 120 }, // 101 mm, red
      { color: "#fefefe", at: 1 }, // 120 mm or more, shared white
    ],
  },
  lst: {
    measures: "How warm the ground is",
    minLabel: "cold",
    maxLabel: "hot",
    reading: "Purple is cold ground. Red is hot ground.",
    // Sampled from GIBS's own MODIS_Land_Surface_Temp colormap: the document
    // the LST tiles are rendered with: rather than drawn by hand. GIBS paints
    // this layer as a *full-spectrum rainbow* (magenta → violet → blue → cyan
    // → green → yellow → orange → red) across 200.3–349.7 K, and that ramp is
    // piecewise-linear in RGB, so stops placed on its hue corners reproduce
    // the rendered ramp instead of approximating it.
    //
    // The five hand-drawn stops these replace were a muted blue → green →
    // yellow → red gradient with no magenta or violet anywhere. That gradient
    // did not merely misread the cold end: it missed the rendered ramp so
    // completely that **all 250 published colours** fell outside
    // NO_DATA_DISTANCE and inverted to no-data. LST was the app's only layer
    // whose probe recovered nothing at all; it now recovers every colour at
    // 0.317 K RMSE. See validation.MEASURED_INVERSION and lstLegend.test.ts.
    //
    // Two deliberate departures from the published colours:
    //   * The end stops sit at 0 and 1 (200 K and 350 K) while GIBS's ramp is
    //     published over 200.3–349.7 K, so each end extrapolates its segment by
    //     0.3 K. The legend bar has to span the probe scale it labels; holding
    //     the ends inside it would leave the bar's extremes uncoloured.
    //   * The cold stop is GIBS's magenta with red pulled 197 → 194. Pure
    //     magenta (#ff00ff) sits 58 units from the published colour: inside
    //     the 60-unit no-data threshold: so the unmodified hue would make an
    //     off-gradient magenta pixel read as a 200 K measurement. The 3/255
    //     nudge buys that separation. Same trade the NDVI ramp above makes
    //     against black.
    stops: [
      { color: "#c200ff", at: 0 }, // 200 K: coldest rendered surface
      { color: "#0100ff", at: 0.198 }, // 229.7 K: violet → pure blue corner
      { color: "#001aff", at: 0.214 }, // 232.1 K
      { color: "#00ffff", at: 0.394 }, // 259.1 K: cyan corner
      { color: "#04fff7", at: 0.398 }, // 259.7 K
      { color: "#0bffe6", at: 0.402 }, // 260.3 K
      { color: "#6dff01", at: 0.51 }, // 276.5 K: green
      { color: "#ffff00", at: 0.666 }, // 299.9 K: yellow corner
      { color: "#ff0400", at: 1 }, // 350 K: hot desert surfaces
    ],
  },
  airtemp: {
    measures: "How warm the air is",
    minLabel: "cold",
    maxLabel: "hot",
    reading: "Blue is cold air. Red is hot air.",
    interpretationNote:
      "The bar covers 220–310 K only. GIBS paints anything colder violet and anything warmer dark crimson: neither is on this ramp, so both read as no-data rather than as the end of the scale.",
    // Colours published in MERRA2_2m_Air_Temperature_Monthly (the colormap the
    // tiles are rendered with). GIBS draws that ramp by interpolating nine
    // ColorBrewer Spectral anchors across 220–310 K, so nine stops placed on
    // those anchors reproduce the rendered ramp rather than approximating it.
    // The previous five hand-drawn stops opened on violet: GIBS's *below-220 K*
    // overflow colour, not its 220 K blue: and ran to a dark red GIBS never
    // paints, so 44 of the 90 ramp colours sat further than the no-data
    // threshold from the gradient and were rejected outright, while the rest
    // inverted at 18.95 K RMSE. See validation.MEASURED_INVERSION and the
    // inversion-validation contract for the measured before/after.
    stops: [
      { color: "#348abb", at: 0 }, // 220 K: coldest rendered temperature
      { color: "#66c2a5", at: 0.125 }, // 231 K
      { color: "#addea3", at: 0.25 }, // 243 K
      { color: "#e6f598", at: 0.375 }, // 254 K
      { color: "#fefdbc", at: 0.5 }, // 265 K
      { color: "#fdd985", at: 0.625 }, // 276 K
      { color: "#fca85e", at: 0.75 }, // 288 K
      { color: "#ef6644", at: 0.875 }, // 299 K
      { color: "#cf384d", at: 1 }, // 310 K: warmest rendered temperature
    ],
  },
  sst: {
    // The 9 km native bin is stated here for the same reason soil moisture
    // states "0-10 cm" and aerosol states "550 nm": GIBS's own title carries
    // the qualifier, and dropping it lets a coastal reading pass for a
    // shoreline measurement when the bin straddles the coast. See
    // variableIdentity.ts.
    //
    // Worded "(9 km)" rather than "(9 km grid)" because this line is
    // white-space: nowrap inside a wrapping row: at 171px it matches the
    // existing "Land surface temperature (day)" and stays under the widest
    // line the legend already renders, so it adds no wrap: and therefore no
    // upward HUD growth: at any viewport. "9 km" is also GIBS's own text.
    measures: "How warm the ocean is, in 9 km squares",
    minLabel: "polar",
    maxLabel: "tropical",
    reading: "Purple is cold water. Red is warm water.",
    // Taken from the ramp GIBS renders MODIS_Sea_Surface_Temperature with
    // (0–32 °C), sampled every ~2 °C. It is a spectral ramp: magenta and
    // deep blue for cold water, green/yellow through the subtropics, red at
    // the warm end: not the smooth cool-to-warm gradient this legend used to
    // draw. That mismatch was not cosmetic: it put the whole 20–24 °C band
    // (27 of 27 ramp colours) outside NO_DATA_DISTANCE, so subtropical water
    // probed as no-data, and a true 8 °C inverted to 0 °C.
    //
    // The cold end is deliberately anchored at GIBS's ~2 °C hue rather than
    // its true 0 °C colour (#2d001c): that colour sits only 53 units from the
    // black GIBS renders where the L3 product has no SST, i.e. inside the
    // 60-unit no-data threshold, so drawing it faithfully would invert land,
    // sea ice, and cloud into plausible near-freezing water. The cost is
    // absolute accuracy below ~4 °C (RMSE 2.8 °C there); the benefit is that
    // empty pixels stay rejected. See docs/validation.md.
    stops: [
      { color: "#550249", at: 0 }, // near-freezing seas (GIBS ~2 °C hue)
      { color: "#7a0677", at: 0.124 },
      { color: "#4d0961", at: 0.185 },
      { color: "#1e124e", at: 0.251 },
      { color: "#1f2e76", at: 0.312 },
      { color: "#214b9e", at: 0.373 },
      { color: "#2878c8", at: 0.438 },
      { color: "#2ea3ef", at: 0.499 },
      { color: "#1ea35d", at: 0.56 },
      { color: "#78d300", at: 0.626 },
      { color: "#f8f500", at: 0.687 },
      { color: "#ffb400", at: 0.748 },
      { color: "#fa6d00", at: 0.813 },
      { color: "#e03e00", at: 0.874 },
      { color: "#b01b00", at: 0.935 },
      { color: "#6e0300", at: 1 }, // warm tropical basins
    ],
  },
  precip: {
    measures: "How hard the rain and snow is, as a rate",
    minLabel: "light",
    maxLabel: "heavy",
    reading:
      "Blue is light rain. Purple is heavier. White is the heaviest. Pale blue is snow. Clear means almost none.",
    interpretationNote:
      "Rates are millimetres per hour, not a total for the month. The steps follow a logarithmic scale, so a small move toward white is a much heavier rate. Rates under 0.1 mm/hr are left clear. Snow uses a pale blue palette that this bar does not draw. Anything heavier than about 36 mm/hr is shown in the same white, because the darkest reds in the satellite scale sit close to empty black. The newest days are an early estimate that NASA later replaces with the final one.",
    // What the globe draws. The NASA tiles are still green to red. lib/rainRecolor
    // repaints them onto this bar, and lib/rainInversion keeps those original
    // colours for the probe. Positions are the same log bins as that ramp
    // (2026-12-08). Light rain starts in blue so it is not read as forest
    // over land or as open ocean. Every stop is well clear of black.
    stops: [
      { color: "#7ec8ff", at: 0 }, // 0.103 mm/hr
      { color: "#3290f5", at: 0.1421 }, // 0.244 mm/hr
      { color: "#2850e6", at: 0.289 }, // 0.613 mm/hr
      { color: "#5a3cd2", at: 0.4266 }, // 1.454 mm/hr
      { color: "#a032c0", at: 0.5734 }, // 3.651 mm/hr
      { color: "#d24290", at: 0.711 }, // 8.660 mm/hr
      { color: "#f096c8", at: 0.8578 }, // 21.752 mm/hr
      { color: "#ffe6f4", at: 0.94 }, // about 36 mm/hr
      { color: "#fff6fb", at: 1 },
    ],
  },
  soil: {
    measures: "How wet the top 0-10 cm of the soil is",
    minLabel: "dry",
    maxLabel: "saturated",
    reading: "Red is dry ground. Blue is wet ground.",
    // Taken from the colormap GIBS actually renders the layer with
    // (colormaps/v1.3/GLDAS_Underground_Soil_Moisture_Monthly.xml): a reversed
    // *spectral* ramp: red = dry, yellow-green mid, blue = wet: not the
    // brown → teal gradient this legend used to draw. Every stop below is a
    // verbatim GIBS anchor colour placed at the position of the 1 kg/m² bin it
    // labels on the 0–50 scale (bin i covers [i, i+1], midpoint i+0.5). Only
    // the two end stops are moved, stretched to 0 and 1 so the bar spans the
    // full scale; that costs half a bin (0.5 kg/m²) at each end.
    stops: [
      { color: "#d53e4f", at: 0 }, // driest ground GIBS draws
      { color: "#f46d43", at: 0.15 },
      { color: "#fdae61", at: 0.29 },
      { color: "#fee08b", at: 0.43 },
      { color: "#e6f598", at: 0.57 },
      { color: "#abdda4", at: 0.71 },
      { color: "#66c2a5", at: 0.85 },
      { color: "#3288bd", at: 1 }, // waterlogged ground
    ],
  },
  aerosol: {
    measures: "Dust and smoke in the air, at 550 nm",
    minLabel: "clear air",
    maxLabel: "thick haze",
    reading:
      "Clear air shows the land and ocean. Yellow is a light haze. Brown is thick smoke or dust.",
    // The colours painted on the globe (lib/aerosolPaint.ts). The bar is
    // still linear from 0 to 0.9. Pale yellow is a light haze. The thick
    // end is a dense brown for every column at 0.9 or above. The probe
    // keeps NASA's ramp.
    stops: [
      { color: "#f6e7b0", at: 0 },
      { color: "#f0d48a", at: 0.28 },
      { color: "#e39a42", at: 0.48 },
      { color: "#b85a22", at: 0.64 },
      { color: "#6b2c12", at: 0.8 },
      { color: "#641208", at: 1 },
    ],
  },
  water: {
    kind: "classes",
    measures: "Where surface water shows that day",
    interpretationNote:
      "Each day's satellite pass scans specific strips of land, so not every lake appears on every date. Dry land stays clear so the photo underneath can show. Cloud is a light grey veil. Snow and ice are their own colour, not dry land.",
    // Official GIBS classification, colormaps/v1.3/OPERA_Dynamic_Surface_Water_Extent.xml.
    // No Data is transparent. Dry land is keyed out on the globe, so it stays
    // off the legend with No Data. Cloud stays, as a labelled veil.
    classes: [
      { color: "#0000ff", label: "Open water" },
      { color: "#b4d5f4", label: "Partial water" },
      { color: "#00ffff", label: "Snow & ice" },
      { color: "#afafaf", label: "Cloud" },
    ],
  },
  landcover: {
    kind: "classes",
    measures: "What kind of land this is",
    // The app's one categorical layer: its swatches are names, not a scale, so
    // it needs a guardrail at least as much as the gradient layers do (see
    // lib/landCoverLegendNote.ts).
    interpretationNote: landCoverLegendNote(),
    // The 17 IGBP classes + Unclassified, colored exactly as GIBS renders
    // them (colormaps/v1.3/MODIS_IGBP_Land_Cover_Type.xml).
    classes: IGBP_LAND_COVER_CLASSES.map(({ code, label }) => ({
      color: rgbHex(IGBP_RENDERED_PALETTE[code]),
      label,
    })),
  },
  terrain: {
    measures: "The shape of the land",
    minLabel: "lowlands",
    maxLabel: "high peaks",
    stops: [
      { color: "#3e7d47", at: 0 }, // low plains read green
      { color: "#b6a86a", at: 0.35 },
      { color: "#8a6a4a", at: 0.65 },
      { color: "#e8e4dc", at: 1 }, // snow-capped elevations
    ],
  },
  nightlights: {
    measures: "How bright the night lights are",
    minLabel: "dark",
    maxLabel: "bright",
    reading: "Dark is unlit land and sea. Bright is a town or city after dark.",
    interpretationNote:
      "A colour here is how bright the night looks. It is not a measured brightness.",
    stops: [
      { color: "#2a3a58", at: 0 },
      { color: "#6a4a28", at: 0.4 },
      { color: "#d4a24a", at: 0.72 },
      { color: "#fff4c8", at: 1 },
    ],
  },
};

function rgbHex({ r, g, b }: { r: number; g: number; b: number }): string {
  return `#${[r, g, b]
    .map((channel) => channel.toString(16).padStart(2, "0"))
    .join("")}`;
}

/** Build the CSS `linear-gradient(...)` for a legend's stops. */
export function gradientCss(stops: LegendStop[]): string {
  const parts = stops.map((s) => `${s.color} ${Math.round(s.at * 100)}%`);
  return `linear-gradient(to right, ${parts.join(", ")})`;
}

/**
 * A layer's colours as a small round swatch for the layer picker: a gradient's
 * own stops run corner to corner, and a categorical layer's classes become
 * hard-edged bands in legend order, so the pill shows what the globe will look
 * like before the scale is read.
 */
export function swatchCss(spec: LegendSpec): string {
  if (spec.kind === "classes") {
    const n = spec.classes.length;
    const bands = spec.classes.map(
      (c, i) =>
        `${c.color} ${Math.round((i / n) * 100)}% ${Math.round(((i + 1) / n) * 100)}%`
    );
    return `linear-gradient(135deg, ${bands.join(", ")})`;
  }
  const parts = spec.stops.map((s) => `${s.color} ${Math.round(s.at * 100)}%`);
  return `linear-gradient(135deg, ${parts.join(", ")})`;
}

/**
 * Words under a colour bar whose numbers are not an everyday unit.
 * The probe still reports the index. The bar says what the colour means.
 */
const PLAIN_TICKS: Partial<
  Record<LayerId, { min: string; mid: string; max: string }>
> = {
  ndvi: { min: "Barren", mid: "Some plants", max: "Lush green" },
  evi: { min: "Sparse", mid: "Some plants", max: "Dense" },
  aerosol: { min: "Clear", mid: "Hazy", max: "Thick" },
  soil: { min: "Dry", mid: "Damp", max: "Soaked" },
  precip: { min: "Drizzle", mid: "Steady rain", max: "A downpour" },
};

export interface LegendTicks {
  min: string;
  mid: string;
  max: string;
  /**
   * The probe's own strings, when the bar shows words or degrees C
   * instead. Absent when the bar already shows the unit a visitor reads.
   */
  detail?: { min: string; mid: string; max: string };
}

/** Kelvin to a whole degree C. 273.15 is the freezing point of water. */
function celsiusFromKelvin(kelvin: number): string {
  return `${Math.round(kelvin - 273.15)} °C`;
}

function wholeCelsius(value: number): string {
  return `${Math.round(value)} °C`;
}

function wholePercent(value: number): string {
  return `${Math.round(value)}%`;
}

/** Millimetres an hour, one decimal under 10 and a whole number above. */
function rainPerHour(value: number): string {
  const rounded = value < 10 ? Math.round(value * 10) / 10 : Math.round(value);
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return `${text} mm/h`;
}

/**
 * Numeric ticks for a layer's gradient bar.
 *
 * Unitless indexes (greenness, smoke) and soil's kg/m² read as short words.
 * Kelvin becomes degrees C. Percent, degrees C, and mm/h stay numbers, just
 * without a trailing ".0". The probe and the CSV keep the scientific unit.
 * `detail` holds that scientific reading when the bar shows something else.
 * Null for categorical layers and for uncalibrated ones (terrain).
 */
export function legendTicks(id: LayerId): LegendTicks | null {
  if (LEGENDS[id].kind === "classes") return null;
  const scale = PROBE_SCALES[id];
  if (!scale.calibrated) return null;
  const fmt = (t: number): string =>
    formatProbeValue(scaleValue(t, scale), scale);
  const precise = { min: fmt(0), mid: fmt(0.5), max: fmt(1) };
  const words = PLAIN_TICKS[id];
  if (words) return { ...words, detail: precise };
  const values = [0, 0.5, 1].map((t) => scaleValue(t, scale));
  let visible: { min: string; mid: string; max: string } | null = null;
  if (scale.unit === "K") {
    visible = {
      min: celsiusFromKelvin(values[0]),
      mid: celsiusFromKelvin(values[1]),
      max: celsiusFromKelvin(values[2]),
    };
  } else if (scale.unit === "°C") {
    visible = {
      min: wholeCelsius(values[0]),
      mid: wholeCelsius(values[1]),
      max: wholeCelsius(values[2]),
    };
  } else if (scale.unit === "%") {
    visible = {
      min: wholePercent(values[0]),
      mid: wholePercent(values[1]),
      max: wholePercent(values[2]),
    };
  } else if (scale.unit === "mm/hr") {
    visible = {
      min: rainPerHour(values[0]),
      mid: rainPerHour(values[1]),
      max: rainPerHour(values[2]),
    };
  } else if (id === "swe") {
    // The top colour is shared by 120 mm through 240 mm, so the tick
    // cannot say a bare 120 mm.
    visible = { min: "0 mm", mid: "60 mm", max: "120 mm or more" };
  }
  if (!visible) return precise;
  const changed =
    visible.min !== precise.min ||
    visible.mid !== precise.mid ||
    visible.max !== precise.max;
  // Kelvin is the only cleaned unit whose number is a different quantity.
  return scale.unit === "K" && changed
    ? { ...visible, detail: precise }
    : visible;
}

/** One swatch + label in an overlay's color key. */
export interface OverlayKeyEntry {
  color: string;
  label: string;
  /**
   * Swatch diameter relative to the largest swatch in its channel (0 to 1).
   * Set only where the overlay itself varies marker size; omitted entries
   * render at the key's default size.
   */
  scale?: number;
  /**
   * Circle is the default. A line or a triangle matches the mark on the globe
   * so a volcano is not read as another earthquake dot.
   */
  mark?: "line" | "triangle" | "cased";
}

/** One visual channel an overlay encodes, and what its swatches mean. */
export interface OverlayKeyChannel {
  /** What this channel encodes, in plain words. */
  title: string;
  /**
   * A shorter title for a narrow sheet. The full title stays in the
   * accessible name. Omit it when the full title already fits.
   */
  shortTitle?: string;
  entries: OverlayKeyEntry[];
}

export interface OverlayKeySpec extends OverlayKeyChannel {
  /**
   * A second channel the same markers encode, when the overlay has one.
   * An overlay that varies both color and size is telling the reader two
   * things at once; a key that names only the color leaves the other half
   * of what is on screen unexplained.
   */
  secondary?: OverlayKeyChannel;
  /**
   * Which records were eligible to be drawn at all.
   *
   * A channel explains what a marker means; it cannot explain what the
   * absence of a marker means. Both geology overlays render a filtered
   * selection: a live magnitude/time threshold, a bundled Holocene
   * inventory: and the datasets' own limitation strings say so, but no
   * user-facing surface renders them. Carried here so the key that is on
   * screen for exactly as long as the markers are can say it too.
   */
  population?: string;
}

/**
 * The size channel's swatches are deliberately neutral rather than tinted:
 * on this overlay color already carries the depth class, so giving a size
 * swatch one of the depth colors would assert a depth the band does not have.
 */
const SIZE_SWATCH_COLOR = "var(--muted)";

/**
 * Magnitude-size key rows, derived from the buckets the overlay draws with, so
 * the swatch sizes are the globe's own ratios rather than hand-picked ones.
 * Scaled against the largest bucket, which keeps the biggest swatch at the
 * key's existing size: the row gains meaning without gaining height.
 */
function magnitudeSizeEntries(): OverlayKeyEntry[] {
  const largest = Math.max(
    ...MAGNITUDE_SIZE_BUCKETS.map((bucket) => bucket.size)
  );
  // Smallest band first, matching the depth row's low-to-high reading order.
  return [...MAGNITUDE_SIZE_BUCKETS].reverse().map(({ label, size }) => ({
    color: SIZE_SWATCH_COLOR,
    label,
    scale: size / largest,
  }));
}

/**
 * Color keys for overlays whose markers are color-coded (beyond the data
 * layer the gradient legend covers). Colors are the same constants the
 * overlays render with, so the key can never drift from the globe.
 */
export const OVERLAY_KEYS: Record<
  "quakes" | "volcanoes" | "plates" | "borders",
  OverlayKeySpec
> = {
  quakes: {
    title: "How deep",
    entries: [
      { color: DEPTH_CLASS_COLORS.shallow, label: "Shallow" },
      { color: DEPTH_CLASS_COLORS.intermediate, label: "Middle" },
      { color: DEPTH_CLASS_COLORS.deep, label: "Deep" },
    ],
    // The overlay sizes each marker by reported magnitude as well as coloring
    // it by depth (see MAGNITUDE_SIZE_BUCKETS). Bands are rendering buckets,
    // not the USGS magnitude classes, and carry no hazard or shaking meaning.
    secondary: {
      title: "How strong",
      entries: magnitudeSizeEntries(),
    },
    population: SEISMICITY_OVERLAY_POPULATION,
  },
  volcanoes: {
    title: "Last eruption",
    entries: [
      {
        color: ERUPTION_CLASS_COLORS.recent,
        label: ERUPTION_CLASS_LABELS.recent,
        mark: "triangle",
      },
      {
        color: ERUPTION_CLASS_COLORS.historic,
        label: ERUPTION_CLASS_LABELS.historic,
        mark: "triangle",
      },
      {
        color: ERUPTION_CLASS_COLORS.holocene,
        label: ERUPTION_CLASS_LABELS.holocene,
        mark: "triangle",
      },
    ],
    population: VOLCANO_OVERLAY_POPULATION,
  },
  plates: {
    title: "Earth's plates",
    entries: [
      {
        color: "#e2a04a",
        label: "Where Earth's plates meet",
        mark: "line",
      },
    ],
  },
  borders: {
    title: "Borders",
    entries: [
      {
        // Written here, not imported from borderStyle. That helper stays with
        // the overlay. Pulling it into this file drops it in the science chunk,
        // and the aerosol ramp then reads its scale before that scale exists.
        color: "#f4f1ea",
        label: "Country borders and coasts",
        mark: "cased",
      },
    ],
  },
};

/** Key spec for an overlay id, or undefined for overlays without one. */
export function overlayKeyFor(id: string): OverlayKeySpec | undefined {
  return id in OVERLAY_KEYS
    ? OVERLAY_KEYS[id as keyof typeof OVERLAY_KEYS]
    : undefined;
}

/**
 * The dataset citation the legend must show for a layer, with the layer's
 * interpretation guardrail when it has one.
 *
 * RoamingEye is provenance-first: every rendered dataset stays cited (METHODS.md,
 * and the providers page's "Citing the data" list). The legend honoured that only
 * where a layer happened to carry an `interpretationNote`: the note was what
 * made the source line render at all, so the DOI rode along as a side effect of
 * an unrelated field. Six layers had one (or are terrain, which builds its note
 * from `terrainContext`); the other five rendered no citation whatsoever, so a
 * reader looking at land-surface temperature, sea-surface temperature, soil
 * moisture, aerosol, or land cover was shown a calibrated colour scale with no
 * statement of which product it came from.
 *
 * Provenance is a property of the layer, not of whether its colours happen to
 * need a caveat, so this derives the citation from `LAYERS[id].dataset` and
 * treats the note as the optional part. Terrain is deliberately excluded: its
 * note is composed by `terrainLayerContext()` from the same `DatasetRef` plus
 * live tile-coverage state the legend owns, and duplicating it here would give
 * that layer two sources of truth.
 *
 * Returns null only for a layer carrying no `DatasetRef` at all: the app cites
 * what it has and never invents an identifier for a product it cannot name.
 */
export interface LegendProvenance {
  /** Link text: the product handle a citation is looked up by. */
  label: string;
  /** DOI, verbatim from the layer's `DatasetRef`; the caller resolves it. */
  doi: string;
  /** GIBS layer id. About this layer is the only place the dock's old code appears. */
  datasetId: string;
  /** The layer's colour guardrail, when it has one. */
  note?: string;
}

export function legendProvenance(id: LayerId): LegendProvenance | null {
  const dataset = LAYERS[id].dataset;
  if (!dataset) return null;
  const note = LEGENDS[id].interpretationNote;
  return {
    label: `${dataset.shortName} v${dataset.version}`,
    doi: dataset.doi,
    datasetId: LAYERS[id].wmsLayer,
    ...(note ? { note } : {}),
  };
}
