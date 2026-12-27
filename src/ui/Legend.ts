import { doiResolverUrl } from "../lib/doiLink";
import { plainLayerSubtitle } from "../lib/plainLanguage";
import { LAYERS, type LayerId } from "../lib/timeline";
import {
  AEROSOL_SMOKE_STORY_READING,
  LEGENDS,
  gradientCss,
  swatchCss,
  legendProvenance,
  legendTicks,
  overlayKeyFor,
  type LegendProvenance,
  type OverlayKeyChannel,
} from "../lib/legend";
import { vegetationRampTickCaveat } from "../lib/vegetationIndexRamp";

type TerrainContext = typeof import("../lib/terrainContext");

/**
 * A compact key for the active data layer: a color-scale bar with end labels
 * and a one-line plain-language description, so first-time visitors know what
 * the colors on the globe mean without hunting for tooltips. Overlays with
 * color-coded markers (quakes, volcanoes) contribute their own key rows
 * while toggled on.
 */
export class Legend {
  private readonly measures: HTMLSpanElement;
  private readonly bar: HTMLDivElement;
  private readonly minLabel: HTMLSpanElement;
  private readonly maxLabel: HTMLSpanElement;
  private values!: HTMLDivElement;
  private readonly reading: HTMLParagraphElement;
  /** A wildfire story is open, so the haze sentence names the thinner smoke. */
  private smokeStory = false;
  private readonly valueTicks: Partial<
    Record<"min" | "mid" | "max", HTMLSpanElement>
  > = {};
  private readonly caption: HTMLParagraphElement;
  private readonly captionBlock: HTMLDivElement;
  private readonly more: HTMLDetailsElement;
  private readonly moreBody: HTMLParagraphElement;
  private readonly sourceNote: HTMLParagraphElement;
  private readonly about: HTMLDivElement;
  private detailsOpen = false;
  private readonly wideQuery: MediaQueryList | null;
  private readonly keys: HTMLDivElement;
  /** Rendered rows per overlay id: one per channel that overlay encodes. */
  private readonly keyRows = new Map<string, HTMLElement[]>();
  private readonly classes: HTMLDivElement;
  private scaleRow!: HTMLElement;
  /**
   * The layer the source note currently describes. Terrain tile coverage
   * arrives asynchronously and independently of the selected layer, so the
   * note's owner has to be tracked rather than inferred from its visibility.
   */
  private readonly root: HTMLElement;
  private readonly photoNote: HTMLParagraphElement;
  private activeLayer!: LayerId;
  /** Home is not terrain, so this note's module loads with that layer. */
  private terrainMod: TerrainContext | null = null;
  private terrainModLoading: Promise<TerrainContext> | null = null;
  private terrainCounts = { requested: 0, loaded: 0, failed: 0 };
  private terrainCoverageNotice =
    "Visible high-resolution tile coverage has not been requested.";

  constructor(container: HTMLElement, initial: LayerId) {
    this.root = container;
    container.classList.add("legend");

    const scale = document.createElement("div");
    scale.className = "legend__scale";

    this.minLabel = document.createElement("span");
    this.minLabel.className = "legend__end";

    this.bar = document.createElement("div");
    this.bar.className = "legend__bar";
    this.bar.setAttribute("role", "img");

    // Numeric min/mid/max under the gradient (calibrated layers only) :
    // the values that turn the color bar from illustration into an axis.
    this.values = document.createElement("div");
    this.values.className = "legend__values";
    for (const key of ["min", "mid", "max"] as const) {
      const tick = document.createElement("span");
      tick.className = "legend__value";
      this.valueTicks[key] = tick;
      this.values.append(tick);
    }

    this.reading = document.createElement("p");
    this.reading.className = "legend__reading";

    const barWrap = document.createElement("div");
    barWrap.className = "legend__bar-wrap";
    barWrap.append(this.bar, this.values, this.reading);

    this.maxLabel = document.createElement("span");
    this.maxLabel.className = "legend__end";

    scale.append(this.minLabel, barWrap, this.maxLabel);

    this.measures = document.createElement("span");
    this.measures.className = "legend__measures";

    this.caption = document.createElement("p");
    this.caption.className = "legend__caption";
    this.moreBody = document.createElement("p");
    this.more = document.createElement("details");
    this.more.className = "legend__more";
    this.more.hidden = true;
    const moreSummary = document.createElement("summary");
    moreSummary.textContent = "More";
    this.more.append(moreSummary, this.moreBody);
    this.captionBlock = document.createElement("div");
    this.captionBlock.className = "legend__caption-block";
    this.captionBlock.append(this.caption, this.more);

    this.sourceNote = document.createElement("p");
    this.sourceNote.className = "legend__source-note";
    this.sourceNote.setAttribute("role", "note");

    const row = document.createElement("div");
    row.className = "legend__row";
    row.append(scale);

    this.about = document.createElement("div");
    this.about.className = "legend__about";

    this.classes = document.createElement("div");
    this.classes.className = "legend__classes";

    this.keys = document.createElement("div");
    this.keys.className = "legend__keys";

    this.photoNote = document.createElement("p");
    this.photoNote.className = "legend__caption legend__photo";
    this.photoNote.hidden = true;
    this.photoNote.textContent =
      "Satellite photo, so the live marks stay easy to see.";

    this.about.append(
      this.measures,
      this.classes,
      this.captionBlock,
      this.sourceNote
    );
    container.append(row, this.keys, this.about, this.photoNote);
    this.wideQuery = window.matchMedia?.("(min-width: 900px)") ?? null;
    this.wideQuery?.addEventListener("change", () => {
      if (this.detailsOpen) this.setDetailsOpen(true);
    });
    this.scaleRow = scale;
    this.setLayer(initial);
  }

  /**
   * Show or hide the color key for an overlay (driven by its toolbar
   * toggle). Overlays without a key are ignored.
   */
  setOverlayKey(id: string, on: boolean): void {
    const existing = this.keyRows.get(id);
    if (!on) {
      for (const row of existing ?? []) row.remove();
      this.keyRows.delete(id);
      return;
    }
    if (existing) return;
    const spec = overlayKeyFor(id);
    if (!spec) return;

    // One row per channel. `.legend__keys` already stacks its children, so an
    // overlay encoding both color and size renders as two rows with no new
    // layout rules; both are tracked together so one toggle removes both.
    // The population note rides the first row's title only: it describes the
    // marker set, not one channel, so repeating it on the size row would say
    // the same thing about the same markers twice.
    const channels = spec.secondary ? [spec, spec.secondary] : [spec];
    const rows = channels.map((channel, index) => {
      const key = buildKeyRow(
        channel,
        index === 0 ? spec.population : undefined
      );
      this.keys.append(key);
      return key;
    });
    this.keyRows.set(id, rows);
  }

  /**
   * The science colour is turned down. Keep the live-mark keys and say why
   * the colour bar is gone.
   */
  setPhotoBase(on: boolean): void {
    this.root.classList.toggle("is-photo", on);
    this.photoNote.hidden = !on;
    if (on) {
      this.photoNote.textContent =
        "Satellite photo, so the live marks stay easy to see.";
    }
  }

  /**
   * A close city view swapped the coarse colour for the satellite photo.
   * Say that in plain words, and keep the live-mark sentence for feeds.
   */
  setClosePhotoNote(on: boolean): void {
    this.root.classList.toggle("is-photo", on);
    this.photoNote.hidden = !on;
    if (on) {
      this.photoNote.textContent =
        "Close-up satellite photo, so streets and land stay sharp.";
    }
  }

  /**
   * The view is the satellite photo, so the greenness scale does not apply.
   * Live marks keep their own note. This only hides the colour bar.
   */
  setSatelliteView(on: boolean): void {
    this.root.classList.toggle("is-satellite", on);
  }

  /**
   * About text. On a wide screen it leaves the dock, which would otherwise
   * grow up over the globe. On a phone it stays in the dock.
   */
  setDetailsOpen(open: boolean): void {
    this.detailsOpen = open;
    const wide = this.wideQuery?.matches ?? false;
    if (open && wide) {
      this.about.classList.add("is-docked-aside");
      document.body.appendChild(this.about);
      return;
    }
    this.about.classList.remove("is-docked-aside");
    if (this.about.parentElement !== this.root)
      this.root.appendChild(this.about);
  }

  /**
   * A wildfire story lifts thinner smoke. The bar stays the same ramp.
   * Calling this before the layer switch keeps the sentence when the
   * layer is applied.
   */
  setSmokeStory(on: boolean): void {
    this.smokeStory = on;
    if (this.activeLayer === "aerosol") this.setLayer("aerosol");
  }

  /** Point the legend at a different data layer. */
  setLayer(id: LayerId): void {
    const spec = LEGENDS[id];
    this.activeLayer = id;
    // The haze sentence is too long to sit beside the year slider.
    this.root.classList.toggle("is-stacked-key", id === "aerosol");
    // Snow cover and smoke keep their plain sentence on a phone. Other
    // views still leave that line to the words under the colour bar.
    this.root.classList.toggle(
      "is-plain-reading",
      id === "snow" || id === "aerosol"
    );
    // Surface water has three named colours. Land cover has too many to name
    // in the dock, so only the short water key shows its words there.
    this.root.classList.toggle("is-named-classes", id === "water");
    // The layer picker's swatch. Published on the root because the picker is a
    // sibling of the legend, not a descendant of it.
    document.documentElement.style.setProperty(
      "--layer-swatch",
      swatchCss(spec)
    );
    this.measures.textContent = spec.measures;
    this.caption.textContent = plainLayerSubtitle(id);
    this.more.open = false;
    this.more.hidden = true;
    this.moreBody.textContent = "";
    const reading =
      id === "aerosol" && this.smokeStory
        ? AEROSOL_SMOKE_STORY_READING
        : spec.kind === "classes"
          ? ""
          : (spec.reading ?? "");
    this.reading.textContent = reading;
    this.reading.hidden = reading.length === 0;
    // Every layer that names a source product cites it here, not only the ones
    // whose colours also need a caveat (lib/legend legendProvenance).
    const provenance = id === "terrain" ? null : legendProvenance(id);
    this.sourceNote.hidden = id !== "terrain" && provenance === null;
    this.sourceNote.replaceChildren();
    if (id === "terrain") {
      if (this.terrainMod) this.renderTerrainSourceNote();
      else {
        void this.ensureTerrainContext().then(() => {
          if (this.activeLayer === "terrain") this.setLayer("terrain");
        });
      }
    } else if (provenance) {
      // The long note sits behind More so the panel stays two or three
      // sentences. The source line itself stays visible.
      const behindMore = id === "precip" && provenance.note;
      this.more.hidden = !behindMore;
      this.moreBody.textContent = behindMore ? provenance.note! : "";
      this.renderSourceNote(
        behindMore ? { ...provenance, note: undefined } : provenance
      );
    }

    // Categorical layers get named class swatches instead of a gradient bar.
    const categorical = spec.kind === "classes";
    this.scaleRow.hidden = categorical;
    this.classes.hidden = !categorical;
    this.classes.replaceChildren();
    if (categorical) {
      for (const entry of spec.classes) {
        const item = document.createElement("span");
        item.className = "legend__key-item";
        const swatch = document.createElement("span");
        swatch.className = "legend__swatch";
        swatch.style.background = entry.color;
        const label = document.createElement("span");
        label.textContent = entry.label;
        item.append(swatch, label);
        this.classes.append(item);
      }
      return;
    }

    this.bar.style.background = gradientCss(spec.stops);
    this.minLabel.textContent = spec.minLabel;
    this.maxLabel.textContent = spec.maxLabel;

    // Plain words, or a unit a visitor already knows. Nothing rather than
    // fake numbers for uncalibrated layers. The bar's accessible name
    // carries the same words, plus the scientific scale when the bar hides it.
    const ticks = legendTicks(id);
    this.values.hidden = ticks === null;
    this.values.classList.toggle(
      "legend__values--words",
      ticks !== null && !/\d/.test(ticks.min)
    );
    for (const key of ["min", "mid", "max"] as const) {
      const tick = this.valueTicks[key]!;
      tick.textContent = ticks?.[key] ?? "";
      const detail = ticks?.detail?.[key];
      if (detail && detail !== ticks[key]) tick.title = detail;
      else tick.removeAttribute("title");
      tick.removeAttribute("aria-label");
    }

    // The vegetation indices are read off our gradient, not GIBS's ramp, and
    // that ramp is non-linear: so the interior tick is an approximation while
    // the end labels are exact. Say so on the word itself rather than growing
    // the legend, which sits over the globe.
    const caveat = ticks === null ? null : vegetationRampTickCaveat(id);
    const mid = this.valueTicks.mid!;
    if (caveat) {
      const detail = ticks?.detail?.mid;
      mid.title = detail ? `${detail}. ${caveat}` : caveat;
      mid.setAttribute("aria-label", `${ticks!.mid}. ${caveat}`);
    }
    // Terrain's end labels ("lowlands" to "high peaks") assert an ordering the
    // rendering does not keep: a colour shaded-relief pixel carries slope and
    // illumination as well as height. Said on the bar itself: the element that
    // makes the claim: rather than in the source note below, because the legend
    // sits over the globe and the note is already two sentences long (same
    // reasoning as the mid-tick caveat above).
    const barCaveat = this.terrainMod
      ? this.terrainMod.reliefShadingLegendCaveat(id)
      : null;
    if (barCaveat) {
      this.bar.title = barCaveat;
    } else {
      this.bar.removeAttribute("title");
    }
    const scaleLabel = ticks
      ? `Color scale from ${ticks.min} to ${ticks.max}`
      : `Color scale from ${spec.minLabel} to ${spec.maxLabel}`;
    const precise = ticks?.detail
      ? ` The numbers behind the colours run from ${ticks.detail.min} to ${ticks.detail.max}.`
      : "";
    const spoken = reading
      ? `${scaleLabel}.${precise} ${reading}`
      : `${scaleLabel}.${precise}`;
    this.bar.setAttribute(
      "aria-label",
      barCaveat ? `${spoken}: ${barCaveat}` : spoken
    );
  }

  setTerrainTileCoverage(
    requested: number,
    loaded: number,
    failed: number
  ): void {
    this.terrainCounts = { requested, loaded, failed };
    const mod = this.terrainMod;
    // Only terrain's own note carries this notice. The previous guard was the
    // note's visibility, which is true for every layer that names a source, so
    // a terrain tile batch: they keep arriving whatever layer is selected :
    // overwrote the active layer's citation and interpretation guardrail with
    // terrain's. Every data layer therefore rendered "Source: ASTGTM v003",
    // miscrediting the product on screen and hiding its DOI and caveat.
    if (!mod || this.activeLayer !== "terrain") return;
    this.terrainCoverageNotice = mod.terrainTileAvailabilityNotice(
      mod.terrainTileAvailability(requested, loaded, failed)
    );
    this.renderTerrainSourceNote();
  }

  private ensureTerrainContext(): Promise<TerrainContext> {
    this.terrainModLoading ??= import("../lib/terrainContext").then((mod) => {
      this.terrainMod = mod;
      const counts = this.terrainCounts;
      this.terrainCoverageNotice = mod.terrainTileAvailabilityNotice(
        mod.terrainTileAvailability(
          counts.requested,
          counts.loaded,
          counts.failed
        )
      );
      return mod;
    });
    return this.terrainModLoading;
  }

  private renderTerrainSourceNote(): void {
    const context = this.terrainMod?.terrainLayerContext();
    if (!context) return;
    const source = document.createElement("a");
    source.href = context.provenance.datasetUrl;
    source.target = "_blank";
    source.rel = "noreferrer";
    source.textContent = `${context.provenance.dataset.shortName} v${context.provenance.dataset.version}`;
    source.setAttribute("aria-label", "ASTER GDEM V003 dataset DOI");
    this.sourceNote.replaceChildren();
    this.sourceNote.append(
      "Source: NASA elevation model. ",
      source,
      `. ${context.accessibleNotice} ${this.terrainCoverageNotice}`
    );
    this.appendSourcesLink();
  }

  private renderSourceNote(provenance: LegendProvenance): void {
    const source = document.createElement("a");
    source.href = doiResolverUrl(provenance.doi);
    source.target = "_blank";
    source.rel = "noreferrer";
    const plain = LAYERS[this.activeLayer].sourcePlain;
    source.textContent = plain;
    source.setAttribute("aria-label", `${plain}, dataset page`);
    this.sourceNote.append(
      source,
      provenance.note ? `. ${provenance.note}` : "."
    );
    this.appendSourcesLink();
  }

  /** Jumps to this layer on the sources page. Outside the disclosure button. */
  private appendSourcesLink(): void {
    const link = document.createElement("a");
    link.className = "legend__sources-link";
    link.href = `#sources/${this.activeLayer}`;
    link.textContent = "Where this data comes from";
    this.sourceNote.append(document.createElement("br"), link);
  }
}

/**
 * The key's default swatch diameter, in rem: the value `.legend__swatch`
 * carries in the stylesheet. Scaled entries are sized against it here rather
 * than in CSS, because the ratios come from the overlay's own bucket sizes.
 */
const SWATCH_REM = 0.55;

/**
 * Build one channel's row: a title and its swatch/label pairs.
 *
 * A scaled entry is drawn at the overlay's own size ratio, anchored so the
 * largest swatch matches the unscaled default: the row shows the real
 * relationship between markers without becoming taller than the rows beside it.
 *
 * `population`: which records were eligible to be drawn: is attached to the
 * title rather than added as visible copy, the same way the vegetation tick
 * caveat rides its number: `.legend__key` wraps, so a sentence in the row
 * would push the swatches onto another line and grow the legend, which sits
 * over the globe. The title keeps its own text as the accessible name so the
 * note extends the row for screen readers instead of replacing it.
 */
function buildKeyRow(
  channel: OverlayKeyChannel,
  population?: string
): HTMLDivElement {
  const key = document.createElement("div");
  key.className = "legend__key";

  const title = document.createElement("span");
  title.className = "legend__key-title";
  if (channel.shortTitle) {
    const full = document.createElement("span");
    full.className = "legend__key-title-long";
    full.textContent = channel.title;
    const brief = document.createElement("span");
    brief.className = "legend__key-title-short";
    brief.textContent = channel.shortTitle;
    title.append(full, brief);
  } else {
    title.textContent = channel.title;
  }
  const accessible = population
    ? `${channel.title}: ${population}`
    : channel.title;
  if (population) title.title = population;
  if (population || channel.shortTitle)
    title.setAttribute("aria-label", accessible);
  key.append(title);

  for (const entry of channel.entries) {
    const item = document.createElement("span");
    item.className = "legend__key-item";
    const swatch = document.createElement("span");
    swatch.className = "legend__swatch";
    if (entry.mark) swatch.classList.add(`legend__swatch--${entry.mark}`);
    swatch.style.background = entry.color;
    if (entry.scale !== undefined) {
      const diameter = `${(SWATCH_REM * entry.scale).toFixed(3)}rem`;
      swatch.style.width = diameter;
      swatch.style.height = diameter;
      // Keeps the smaller swatches on the same baseline as their labels once
      // they no longer fill the row's default height.
      swatch.style.flex = "0 0 auto";
    }
    const label = document.createElement("span");
    label.textContent = entry.label;
    item.append(swatch, label);
    key.append(item);
  }

  return key;
}
