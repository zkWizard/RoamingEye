import { describe, it, expect } from "vitest";
import {
  LEGENDS,
  OVERLAY_KEYS,
  gradientCss,
  swatchCss,
  legendProvenance,
  legendTicks,
  overlayKeyFor,
} from "./legend";
import { vegetationIndexLegendNote } from "./vegetationIndexRenderedRange";
import { PLATE_EDGE_COLOR, PLATE_EDGE_WORDS } from "./plateStyle";
import { BORDER_CORE, BORDER_LINE_WORDS } from "./borderStyle";
import { PROBE_SCALES } from "./probe";
import { LAYERS, LAYER_ORDER } from "./timeline";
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

describe("LEGENDS", () => {
  it("covers every data layer", () => {
    for (const id of LAYER_ORDER) {
      expect(LEGENDS[id], `missing legend for layer "${id}"`).toBeDefined();
    }
  });

  it("has non-empty labels and measure text", () => {
    for (const spec of Object.values(LEGENDS)) {
      expect(spec.measures.length).toBeGreaterThan(0);
      if (spec.kind === "classes") continue;
      expect(spec.minLabel.length).toBeGreaterThan(0);
      expect(spec.maxLabel.length).toBeGreaterThan(0);
    }
  });

  it("spans the full 0..1 range with sorted stops (gradient legends)", () => {
    for (const [id, spec] of Object.entries(LEGENDS)) {
      if (spec.kind === "classes") continue;
      expect(spec.stops.length, id).toBeGreaterThanOrEqual(2);
      expect(spec.stops[0].at, id).toBe(0);
      expect(spec.stops[spec.stops.length - 1].at, id).toBe(1);
      for (let i = 1; i < spec.stops.length; i++) {
        expect(spec.stops[i].at, id).toBeGreaterThan(spec.stops[i - 1].at);
      }
    }
  });

  it("uses valid hex colors", () => {
    for (const spec of Object.values(LEGENDS)) {
      const colors =
        spec.kind === "classes"
          ? spec.classes.map((c) => c.color)
          : spec.stops.map((s) => s.color);
      for (const color of colors) {
        expect(color).toMatch(/^#[0-9a-f]{6}$/i);
      }
    }
  });

  it("gives the categorical surface-water layer the official GIBS classes", () => {
    const spec = LEGENDS.water;
    expect(spec.kind).toBe("classes");
    if (spec.kind !== "classes") return;
    expect(spec.classes.map((entry) => entry.label)).toEqual([
      "Open water",
      "Partial water",
      "Snow & ice",
      "Cloud",
    ]);
    expect(spec.classes.map((entry) => entry.color)).toEqual([
      "#0000ff",
      "#b4d5f4",
      "#00ffff",
      "#afafaf",
    ]);
    expect(
      spec.classes.some((entry) => /no data|not water/i.test(entry.label))
    ).toBe(false);
    expect(spec.interpretationNote).toContain("not every lake appears");
    expect(spec.interpretationNote).toContain("Dry land stays clear");
    expect(spec.interpretationNote).not.toMatch(/\u2014/);
  });

  it("gives the categorical land-cover layer all 17 IGBP classes", () => {
    const spec = LEGENDS.landcover;
    expect(spec.kind).toBe("classes");
    if (spec.kind !== "classes") return;
    // 17 IGBP classes + Unclassified, each named.
    expect(spec.classes).toHaveLength(18);
    for (const entry of spec.classes) {
      expect(entry.label.length).toBeGreaterThan(0);
    }
    const labels = spec.classes.map((c) => c.label.toLowerCase());
    expect(labels.some((l) => l.includes("cropland"))).toBe(true);
    expect(labels.some((l) => l.includes("urban"))).toBe(true);
  });

  it("gives a plain sentence to every numbered color bar", () => {
    for (const id of LAYER_ORDER) {
      const spec = LEGENDS[id];
      if (spec.kind === "classes") {
        expect("reading" in spec).toBe(false);
        continue;
      }
      if (id === "terrain") {
        expect(spec.reading).toBeUndefined();
        continue;
      }
      if (id === "nightlights") {
        expect(spec.reading).toBe(
          "Dark is unlit land and sea. Bright is a town or city after dark."
        );
        expect(spec.interpretationNote).toContain("not a measured brightness");
        expect(spec.minLabel).toBe("dark");
        expect(spec.maxLabel).toBe("bright");
        continue;
      }
      expect(spec.reading, id).toBeTruthy();
      expect(spec.reading, id).not.toMatch(/\u2014/);
    }
    expect(LEGENDS.ndvi.kind === "classes" ? "" : LEGENDS.ndvi.reading).toBe(
      "Darker green is where plants are thriving."
    );
    expect(
      LEGENDS.precip.kind === "classes" ? "" : LEGENDS.precip.reading
    ).toBe(
      "Blue is light rain. Purple is heavier. White is the heaviest. Pale blue is snow. Clear means almost none."
    );
    expect(LEGENDS.snow.kind === "classes" ? "" : LEGENDS.snow.reading).toBe(
      "Yellow is a little snow. Red is full cover."
    );
    expect(LEGENDS.swe.kind === "classes" ? "" : LEGENDS.swe.maxLabel).toBe(
      "120 mm or more"
    );
    expect(LEGENDS.swe.kind === "classes" ? "" : LEGENDS.swe.minLabel).toBe(
      "0 mm"
    );
  });

  it("describes vegetation-index colors without inferring cover or condition", () => {
    // The exact sentence is derived from the measured GIBS ramp and pinned in
    // vegetationIndexRenderedRange.test.ts. What this suite guards is the
    // property: the note disclaims cover/biomass/condition, and it says a gap
    // in the layer is undrawn rather than low.
    expect(LEGENDS.ndvi).toMatchObject({
      minLabel: "Bare",
      maxLabel: "Lush",
      interpretationNote: vegetationIndexLegendNote("ndvi"),
    });
    expect(LEGENDS.evi).toMatchObject({
      minLabel: "Sparse",
      maxLabel: "Dense",
      interpretationNote: vegetationIndexLegendNote("evi"),
    });
    for (const index of ["ndvi", "evi"] as const) {
      const note = vegetationIndexLegendNote(index);
      expect(note).toContain(
        "color does not measure vegetation cover, biomass, or condition"
      );
      expect(note).toContain("not low greenness");
    }
  });
});

describe("OVERLAY_KEYS", () => {
  it("has a titled, non-empty key per color-coded overlay", () => {
    for (const [id, spec] of Object.entries(OVERLAY_KEYS)) {
      expect(spec.title.length, id).toBeGreaterThan(0);
      expect(spec.entries.length, id).toBeGreaterThanOrEqual(
        id === "plates" || id === "borders" ? 1 : 2
      );
      for (const entry of spec.entries) {
        expect(entry.color, id).toMatch(/^#[0-9a-f]{6}$/i);
        expect(entry.label.length, id).toBeGreaterThan(0);
      }
    }
  });

  it("keys use the exact colors the overlays render with", () => {
    expect(OVERLAY_KEYS.quakes.entries.map((e) => e.color)).toEqual(
      Object.values(DEPTH_CLASS_COLORS)
    );
    expect(OVERLAY_KEYS.volcanoes.entries.map((e) => e.color)).toEqual(
      Object.values(ERUPTION_CLASS_COLORS)
    );
  });

  it("covers the seismological depth classes in order", () => {
    expect(OVERLAY_KEYS.quakes.entries.map((e) => e.label)).toEqual([
      "Shallow",
      "Middle",
      "Deep",
    ]);
  });

  it("names the eruption bands eruptionClass assigns, in order", () => {
    // Sourced from volcanoes.ts so the key cannot drift from the classifier
    // the overlay colors with — the same contract as the colors above.
    expect(OVERLAY_KEYS.volcanoes.entries.map((e) => e.label)).toEqual(
      Object.values(ERUPTION_CLASS_LABELS)
    );
    expect(OVERLAY_KEYS.volcanoes.entries.map((e) => e.label)).toEqual([
      "Since 1900",
      "Year 0 to 1899",
      "Very old, or year unknown",
    ]);
    expect(
      OVERLAY_KEYS.volcanoes.entries.every((e) => e.mark === "triangle")
    ).toBe(true);
  });
});

describe("OVERLAY_KEYS quake magnitude-size channel", () => {
  it("names the second thing quake markers encode", () => {
    // Color is depth; size is the reported magnitude. Only the first was ever
    // stated, so the largest dots on the globe carried no stated meaning.
    const size = OVERLAY_KEYS.quakes.secondary;
    expect(size).toBeDefined();
    expect(size!.title).toBe("How strong");
  });

  it("covers every rendered magnitude band, smallest first", () => {
    expect(OVERLAY_KEYS.quakes.secondary!.entries.map((e) => e.label)).toEqual([
      "Light to moderate",
      "Moderate to strong",
      "Strong to major",
    ]);
  });

  it("takes its labels and ratios from the buckets the overlay draws with", () => {
    // Same contract as the colors above: one definition, so the key cannot
    // drift from the sizes on the globe.
    const entries = OVERLAY_KEYS.quakes.secondary!.entries;
    expect(entries.map((e) => e.label)).toEqual(
      [...MAGNITUDE_SIZE_BUCKETS].reverse().map((b) => b.label)
    );
    const largest = Math.max(...MAGNITUDE_SIZE_BUCKETS.map((b) => b.size));
    expect(entries.map((e) => e.scale)).toEqual(
      [...MAGNITUDE_SIZE_BUCKETS].reverse().map((b) => b.size / largest)
    );
  });

  it("scales swatches within the key's own size, largest anchored at 1", () => {
    const scales = OVERLAY_KEYS.quakes.secondary!.entries.map((e) => e.scale!);
    expect(Math.max(...scales)).toBe(1);
    for (const scale of scales) {
      expect(scale).toBeGreaterThan(0);
      expect(scale).toBeLessThanOrEqual(1);
    }
    // Strictly increasing, so the row reads as a size ramp rather than three
    // swatches that happen to differ.
    expect([...scales].sort((a, b) => a - b)).toEqual(scales);
  });

  it("keeps the size swatches neutral so they assert no depth", () => {
    // Depth already owns color on this overlay; tinting a size swatch with a
    // depth color would claim a depth the magnitude band does not have.
    for (const entry of OVERLAY_KEYS.quakes.secondary!.entries) {
      expect(entry.color).not.toMatch(/^#/);
      expect(Object.values(DEPTH_CLASS_COLORS)).not.toContain(entry.color);
    }
  });

  it("leaves single-channel overlays without a second row", () => {
    expect(OVERLAY_KEYS.volcanoes.secondary).toBeUndefined();
    for (const entry of OVERLAY_KEYS.volcanoes.entries) {
      expect(entry.scale).toBeUndefined();
    }
  });
});

describe("OVERLAY_KEYS marker population", () => {
  it("states which records were eligible to be drawn, for both overlays", () => {
    // A channel says what a marker means; only this says what no marker means.
    expect(OVERLAY_KEYS.quakes.population).toBe(SEISMICITY_OVERLAY_POPULATION);
    expect(OVERLAY_KEYS.volcanoes.population).toBe(VOLCANO_OVERLAY_POPULATION);
  });

  it("names the seismicity selection the feed actually applies", () => {
    // Both filters, because either one alone understates what is missing.
    expect(SEISMICITY_OVERLAY_POPULATION).toContain("4.5 or bigger");
    expect(SEISMICITY_OVERLAY_POPULATION).toContain("30 days");
    expect(SEISMICITY_OVERLAY_POPULATION).toContain("blank area");
  });

  it("names the volcano inventory rather than implying every vent", () => {
    expect(VOLCANO_OVERLAY_POPULATION).toContain("several thousand years");
    expect(VOLCANO_OVERLAY_POPULATION).toContain("blank area");
  });

  it("reads an absent marker as unrecorded, never as an all-clear", () => {
    // The whole point of the note: absence is a property of the selection,
    // not of the ground. Neither may be read as a hazard or risk statement.
    for (const note of [
      SEISMICITY_OVERLAY_POPULATION,
      VOLCANO_OVERLAY_POPULATION,
    ]) {
      expect(note.toLowerCase()).toContain("blank area");
      expect(note).not.toMatch(/hazard|risk|forecast|danger|safe/i);
    }
  });

  it("stays out of the channel rows so the key gains no height", () => {
    // The note describes the marker set, so it belongs to the spec rather than
    // to a channel; a secondary channel carrying one would repeat it verbatim.
    expect(OVERLAY_KEYS.quakes.secondary).not.toHaveProperty("population");
  });
});

describe("overlayKeyFor", () => {
  it("resolves known overlay ids and rejects the rest", () => {
    expect(overlayKeyFor("quakes")).toBe(OVERLAY_KEYS.quakes);
    expect(overlayKeyFor("volcanoes")).toBe(OVERLAY_KEYS.volcanoes);
    expect(overlayKeyFor("plates")?.entries[0]).toMatchObject({
      color: PLATE_EDGE_COLOR,
      label: PLATE_EDGE_WORDS,
    });
    expect(overlayKeyFor("borders")?.entries[0]).toMatchObject({
      color: BORDER_CORE,
      label: BORDER_LINE_WORDS,
      mark: "cased",
    });
    expect(BORDER_LINE_WORDS).not.toMatch(/on the data|\u2014/);
    expect(overlayKeyFor("cities")).toBeUndefined();
    expect(overlayKeyFor("")).toBeUndefined();
  });
});

describe("legendTicks", () => {
  it("prints min/mid/max in the layer's units for calibrated gradients", () => {
    // Unitless indexes say what the colour means. The probe string stays
    // on detail, at the same precision a probed value uses.
    expect(legendTicks("ndvi")).toEqual({
      min: "Barren",
      mid: "Some plants",
      max: "Lush green",
      detail: { min: "0.000", mid: "0.500", max: "1.000" },
    });
    expect(legendTicks("aerosol")).toEqual({
      min: "Clear",
      mid: "Hazy",
      max: "Thick",
      detail: { min: "0.000", mid: "0.450", max: "0.900" },
    });
    expect(legendTicks("evi")).toMatchObject({
      min: "Sparse",
      mid: "Some plants",
      max: "Dense",
    });
    expect(legendTicks("evi")?.detail).toEqual({
      min: "0.000",
      mid: "0.500",
      max: "1.000",
    });
    expect(legendTicks("snow")).toEqual({
      min: "0%",
      mid: "50%",
      max: "100%",
    });
    expect(legendTicks("swe")).toEqual({
      min: "0 mm",
      mid: "60 mm",
      max: "120 mm or more",
    });
    expect(legendTicks("lst")).toEqual({
      min: "-73 °C",
      mid: "2 °C",
      max: "77 °C",
      detail: { min: "200.0 K", mid: "275.0 K", max: "350.0 K" },
    });
    expect(legendTicks("airtemp")).toEqual({
      min: "-53 °C",
      mid: "-8 °C",
      max: "37 °C",
      detail: { min: "220.0 K", mid: "265.0 K", max: "310.0 K" },
    });
    expect(legendTicks("sst")).toEqual({
      min: "0 °C",
      mid: "16 °C",
      max: "32 °C",
    });
    expect(legendTicks("precip")).toMatchObject({
      min: "Drizzle",
      mid: "Steady rain",
      max: "A downpour",
    });
    expect(legendTicks("precip")?.detail?.min).toMatch(/mm/);
    expect(legendTicks("soil")).toEqual({
      min: "Dry",
      mid: "Damp",
      max: "Soaked",
      detail: { min: "0.0 kg/m²", mid: "25.0 kg/m²", max: "50.0 kg/m²" },
    });
  });

  it("keeps visitor ticks free of a bare scientific decimal", () => {
    for (const id of ["ndvi", "evi", "aerosol", "soil"] as const) {
      const ticks = legendTicks(id);
      expect(ticks, id).not.toBeNull();
      for (const label of [ticks!.min, ticks!.mid, ticks!.max]) {
        expect(label, id).not.toMatch(/^\d/);
        expect(label, id).not.toMatch(/\u2014/);
      }
    }
    for (const id of ["lst", "airtemp", "sst"] as const) {
      const ticks = legendTicks(id);
      expect(ticks!.min, id).toContain("°C");
      expect(ticks!.max, id).not.toMatch(/K/);
    }
  });

  it("shows nothing rather than fake numbers for uncalibrated layers", () => {
    // Terrain's shaded relief is inversion-ambiguous — honestly unticked.
    expect(legendTicks("terrain")).toBeNull();
    expect(legendTicks("nightlights")).toBeNull();
  });

  it("declines categorical layers (class swatches, not a gradient)", () => {
    expect(legendTicks("landcover")).toBeNull();
    expect(legendTicks("water")).toBeNull();
  });

  it("ticks every calibrated gradient layer, exactly", () => {
    // The rule, not a snapshot: ticks ⟺ calibrated gradient. Stays true as
    // more layers gain colormap-derived physical scales.
    for (const [id, spec] of Object.entries(LEGENDS)) {
      const scale = PROBE_SCALES[id as keyof typeof PROBE_SCALES];
      const expectTicks = spec.kind !== "classes" && scale.calibrated;
      expect(legendTicks(id as keyof typeof PROBE_SCALES) !== null, id).toBe(
        expectTicks
      );
    }
  });
});

describe("swatchCss", () => {
  it("runs a gradient layer's own stops corner to corner", () => {
    const css = swatchCss({
      measures: "x",
      minLabel: "low",
      maxLabel: "high",
      stops: [
        { color: "#000000", at: 0 },
        { color: "#ffffff", at: 1 },
      ],
    });
    expect(css).toBe("linear-gradient(135deg, #000000 0%, #ffffff 100%)");
  });

  it("gives each class an equal hard-edged band, in legend order", () => {
    const css = swatchCss({
      kind: "classes",
      measures: "x",
      classes: [
        { color: "#ff0000", label: "a" },
        { color: "#00ff00", label: "b" },
        { color: "#0000ff", label: "c" },
        { color: "#ffffff", label: "d" },
      ],
    });
    expect(css).toBe(
      "linear-gradient(135deg, #ff0000 0% 25%, #00ff00 25% 50%, #0000ff 50% 75%, #ffffff 75% 100%)"
    );
  });

  it("has a swatch for every layer", () => {
    for (const id of LAYER_ORDER) {
      expect(swatchCss(LEGENDS[id])).toMatch(/^linear-gradient\(135deg, #/);
    }
  });
});

describe("gradientCss", () => {
  it("renders stops as a left-to-right linear gradient", () => {
    const css = gradientCss([
      { color: "#000000", at: 0 },
      { color: "#ffffff", at: 1 },
    ]);
    expect(css).toBe("linear-gradient(to right, #000000 0%, #ffffff 100%)");
  });

  it("rounds fractional positions to whole percentages", () => {
    const css = gradientCss([
      { color: "#111111", at: 0 },
      { color: "#222222", at: 1 / 3 },
      { color: "#333333", at: 1 },
    ]);
    expect(css).toContain("#222222 33%");
  });
});

describe("legend dataset provenance", () => {
  // The invariant this exists to hold: a rendered dataset stays cited. Before
  // `legendProvenance`, the source line rode on `interpretationNote`, so a
  // layer without a colour caveat silently showed no citation at all.
  it("cites every layer that names a source product", () => {
    const uncited = LAYER_ORDER.filter(
      (id) => LAYERS[id].dataset && legendProvenance(id) === null
    );
    expect(uncited).toEqual([]);
  });

  it("covers the layers that carry no interpretation note", () => {
    // These rendered a calibrated colour scale with no stated source. Land
    // cover was a fifth until it gained a categorical guardrail of its own
    // (lib/landCoverLegendNote.ts); the invariant here is unchanged — a layer
    // carrying no note is still cited.
    for (const id of ["lst", "sst", "soil", "aerosol"] as const) {
      expect(LEGENDS[id].interpretationNote).toBeUndefined();
      const provenance = legendProvenance(id);
      expect(provenance).not.toBeNull();
      expect(provenance!.note).toBeUndefined();
      expect(provenance!.label).toBe(
        `${LAYERS[id].dataset!.shortName} v${LAYERS[id].dataset!.version}`
      );
      expect(provenance!.doi).toBe(LAYERS[id].dataset!.doi);
      expect(provenance!.datasetId).toBe(LAYERS[id].wmsLayer);
    }
  });

  it("keeps the interpretation note alongside the citation", () => {
    const ndvi = legendProvenance("ndvi");
    expect(ndvi?.note).toBe(LEGENDS.ndvi.interpretationNote);
    expect(ndvi?.label).toBe("MOD13A3 v061");
    expect(ndvi?.datasetId).toBe("MODIS_Terra_L3_NDVI_Monthly");
  });

  it("transcribes the DOI rather than resolving or reformatting it", () => {
    // The caller builds the resolver URL, so a legend citation and the
    // providers page cannot disagree about the link for one product.
    for (const id of LAYER_ORDER) {
      const provenance = legendProvenance(id);
      if (!provenance) continue;
      expect(provenance.doi).toBe(LAYERS[id].dataset!.doi);
      expect(provenance.doi).not.toContain("https://");
      expect(provenance.datasetId).toBe(LAYERS[id].wmsLayer);
      expect(provenance.datasetId).not.toBe(LAYERS[id].sourcePlain);
    }
  });
});
