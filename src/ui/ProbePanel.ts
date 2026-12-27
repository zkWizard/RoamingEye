import {
  anomalySeries,
  csvDecimals,
  formatProbeValue,
  probePlotRange,
  quantizationStep,
  seriesStats,
  scaleValue,
  uncertaintyText,
  type ProbeScale,
} from "../lib/probe";
import { trendSummary, trendClause, type TrendSummary } from "../lib/trend";
import { probeAbsenceStatusLine } from "../lib/probeAbsenceStatus";
import {
  seasonalSamplingBalance,
  seasonalSamplingClause,
} from "../lib/seasonalSamplingBalance";
import type { ProbeMode } from "../probe/ProbeSampler";

/** The user-toggleable sampling modes (regions are drawn, not toggled). */
export type PanelMode = Exclude<ProbeMode, "region">;
import type { LayerId, YearMonth } from "../lib/timeline";
import {
  inversionAccuracyClause,
  probeInversionAccuracy,
} from "../lib/probeInversionAccuracy";
import {
  probeSstExtremeCensoring,
  sstExtremeBoundPrefix,
  sstExtremeCensoringClause,
} from "../lib/probeSstExtremeCensoring";
import {
  probeSstTrendCensoring,
  sstTrendCensored,
} from "../lib/probeSstTrendCensoring";
import {
  probeSstColdEndAccuracy,
  sstColdEndAccuracyClause,
} from "../lib/sstColdEndAccuracy";
import {
  aerosolCeilingBoundPrefix,
  aerosolCeilingCensoringClause,
  probeAerosolCeilingCensoring,
} from "../lib/probeAerosolCeilingCensoring";
import { averagedSstCensoringNote } from "../lib/marineAveragedSstCensoring";
import { averagedAerosolCensoringNote } from "../lib/probeAerosolAveragedCensoring";
import { averagedLstCensoringNote } from "../lib/probeLstAveragedCensoring";
import type { MarineAveragedSstFootprint } from "../lib/marineAveragedSstSupport";
import { probeRecordGaps, probeRecordGapsClause } from "../lib/probeRecordGaps";
import { probeSstSamplingGateClause } from "../lib/sstObservingConstraints";
import { probeLstSamplingGateClause } from "../lib/lstObservingConstraints";
import {
  lstExtremeBoundPrefix,
  lstExtremeCensoringClause,
  probeLstExtremeCensoring,
} from "../lib/probeLstExtremeCensoring";
import { probeVegetationSamplingGateClause } from "../lib/vegetationObservingConstraints";
import { uncalibratedVegetationAccuracyClause } from "../lib/vegetationIndexRamp";
import { ThinkingOrb } from "./ThinkingOrb";
import {
  CHART_PLACE_LABELS,
  CHART_READING_LABELS,
  CHECKING_PAST_YEARS,
  chartAxisTicks,
  chartHoverText,
  historySummaryLine,
  MEASUREMENT_DETAILS_LABEL,
} from "../lib/chartPlain";
import { watchPhoneProbeChart } from "./phoneProbePlace";

/** What the current series is: which layer, and where it was sampled. */
export interface ProbeSeriesContext {
  layerId: LayerId;
  /** Omitted for drawn regions, whose mean spans many latitudes. */
  latitude?: number;
}

/**
 * The probe result card: a time-series chart of the sampled values at a
 * clicked location, a status/stat line, and a CSV download. Fills in
 * progressively as the sampler streams values, so long records feel alive
 * rather than stuck behind a spinner.
 *
 * Two toggles shape the analysis:
 *  - Place: "This spot" vs "Surrounding area". Switching re-samples.
 *  - Reading: "Actual level" vs "Compared to usual". A pure re-render.
 *    The comparison is where a seasonal swing stops hiding a real change.
 */

type ProbeView = "values" | "anomaly";

/**
 * Join readout segments with the panel's separator, dropping the ones that did
 * not speak. Every clause helper returns "" or null when its conditions do not
 * hold, so filtering is what keeps an ordinary readout free of empty slots —
 * and what keeps a lazily-appended clause from opening with a bare separator
 * when the half it extends happens to be empty.
 */
const joinSegments = (...parts: (string | null | undefined)[]): string =>
  parts.filter(Boolean).join(" · ");

export class ProbePanel {
  private readonly root: HTMLElement;
  private readonly title: HTMLElement;
  private readonly subtitle: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly tip: HTMLElement;
  private readonly status: HTMLElement;
  // Turns beside the status line while a record streams in (see setStatus).
  private readonly orb = new ThinkingOrb("listening", 20, "probe__orb");
  private readonly detail: HTMLElement;
  /** Scientific min, mean, and max. Inside the closed disclosure. */
  private readonly reading: HTMLElement;
  private readonly measure: HTMLDetailsElement;
  /** Months NASA never released inside the charted span. */
  private gapMonths: readonly YearMonth[] = [];
  private readonly downloadBtn: HTMLButtonElement;
  private readonly copyBtn: HTMLButtonElement;
  private readonly closeUpBtn: HTMLButtonElement;
  private readonly photoChip: HTMLButtonElement;
  private readonly regionBlock: HTMLElement;
  private readonly regionPlace: HTMLElement;
  private readonly regionSize: HTMLElement;
  private readonly regionSentence: HTMLElement;
  private readonly regionAgain: HTMLButtonElement;
  private readonly regionActions: HTMLElement;
  private readonly chartToggle: HTMLButtonElement;
  private regionAgainHandler: (() => void) | null = null;
  private closeUpHandler: (() => void) | null = null;
  private copyResetTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly modeButtons = new Map<PanelMode, HTMLButtonElement>();
  private modeSegment!: HTMLElement;
  private readonly viewButtons = new Map<ProbeView, HTMLButtonElement>();

  private months: YearMonth[] = [];
  private values: (number | null)[] = [];
  /** Per-month usable footprint share; null when the mode measures none. */
  private validFractions: (number | null)[] | null = null;
  private scale: ProbeScale | undefined;
  private context: ProbeSeriesContext | undefined;
  /** Bumped per series so a late lazy summary of an old probe is discarded. */
  private seriesToken = 0;
  private csv: (() => string) | undefined;
  private csvFilename = "probe.csv";
  private view: ProbeView = "values";
  private modeValue: PanelMode = "point";
  /** Last plot, so a hover can name the month under the pointer. */
  private plot: {
    padLeft: number;
    plotW: number;
    series: (number | null)[];
  } | null = null;
  /**
   * Whatever had focus when the panel opened — the globe, for both gestures
   * that open it (Enter on the aim, or a click). The panel is `display:none`
   * when closed, so dismissing it from a control inside itself destroys the
   * focused element and drops focus on `<body>`; this is where it goes back.
   */
  private opener: HTMLElement | null = null;

  constructor(
    container: HTMLElement,
    private readonly onClose?: () => void,
    private readonly onModeChange?: (mode: PanelMode) => void,
    /**
     * Voice for the CSV copy, which is otherwise reported in pixels only. See
     * `copyCsv` — the share button and the imagery-URL button already take one
     * for the same reason.
     */
    private readonly announce?: (message: string) => void
  ) {
    this.root = container;
    this.root.classList.add("probe");
    this.root.setAttribute("aria-hidden", "true");
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-label", "History");

    const header = document.createElement("div");
    header.className = "probe__header";

    const heading = document.createElement("div");
    this.title = document.createElement("h2");
    this.title.className = "probe__title";
    this.subtitle = document.createElement("p");
    this.subtitle.className = "probe__subtitle";
    heading.append(this.title, this.subtitle);

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "probe__close";
    closeBtn.textContent = "Close";
    closeBtn.addEventListener("click", () => {
      this.dismiss();
    });

    header.append(heading, closeBtn);

    this.regionBlock = document.createElement("div");
    this.regionBlock.className = "probe__region";
    this.regionBlock.hidden = true;
    this.regionPlace = document.createElement("p");
    this.regionPlace.className = "probe__region-place";
    this.regionSize = document.createElement("p");
    this.regionSize.className = "probe__region-size";
    this.regionSentence = document.createElement("p");
    this.regionSentence.className = "probe__region-sentence";
    this.regionSentence.setAttribute("role", "status");
    this.regionAgain = document.createElement("button");
    this.regionAgain.type = "button";
    this.regionAgain.className = "probe__region-again";
    this.regionAgain.textContent = "Draw again";
    this.regionAgain.addEventListener("click", () => {
      this.regionAgainHandler?.();
    });
    this.chartToggle = document.createElement("button");
    this.chartToggle.type = "button";
    this.chartToggle.className = "probe__chart-toggle";
    this.chartToggle.hidden = true;
    this.chartToggle.textContent = "See the chart";
    this.chartToggle.addEventListener("click", () => this.toggleChartFold());

    this.regionActions = document.createElement("div");
    this.regionActions.className = "probe__region-actions";

    // `role="dialog"` promises Escape dismisses this, and it did not — the only
    // way out was to find the close button, 20 Tabs along the ring. The handler
    // sits on the panel, not the document, so it fires only while focus is
    // inside: from the globe, Escape keeps its existing meaning (disarming the
    // region drawer), which a document-level listener would have swallowed.
    this.root.addEventListener("keydown", (e) => {
      if (e.key === "Escape") this.dismiss();
    });

    // Mode (re-samples) and view (re-renders) segmented toggles.
    const options = document.createElement("div");
    options.className = "probe__options";
    this.modeSegment = this.buildSegment(
      "Place",
      [
        ["point", CHART_PLACE_LABELS.point],
        ["area", CHART_PLACE_LABELS.area],
      ],
      this.modeButtons,
      (mode) => this.selectMode(mode as PanelMode)
    );
    options.append(
      this.modeSegment,
      this.buildSegment(
        "Reading",
        [
          ["values", CHART_READING_LABELS.values],
          ["anomaly", CHART_READING_LABELS.anomaly],
        ],
        this.viewButtons,
        (view) => this.selectView(view as ProbeView)
      )
    );

    this.canvas = document.createElement("canvas");
    this.canvas.className = "probe__chart";
    this.tip = document.createElement("p");
    this.tip.className = "probe__tip";
    this.tip.hidden = true;
    this.tip.setAttribute("aria-hidden", "true");
    this.canvas.addEventListener("pointermove", (event) => {
      this.onChartHover(event);
    });
    this.canvas.addEventListener("pointerleave", () => {
      this.tip.hidden = true;
    });

    this.status = document.createElement("p");
    this.status.className = "probe__status";
    // Politeness is set per WRITE, not once here — see setStatus. The attribute
    // still has to exist from the start: a live region has to be in the tree
    // before the mutation it announces, or the first message is missed.
    this.status.setAttribute("aria-live", "polite");
    const statusRow = document.createElement("div");
    statusRow.className = "probe__status-row";
    this.orb.canvas.hidden = true;
    statusRow.append(this.orb.canvas, this.status);

    // Scientific notes stay behind a closed disclosure. The summary line under
    // the chart is the plain reading. Neither half is a live region.
    this.measure = document.createElement("details");
    this.measure.className = "probe__measure";
    this.measure.hidden = true;
    const measureSummary = document.createElement("summary");
    measureSummary.textContent = MEASUREMENT_DETAILS_LABEL;
    this.reading = document.createElement("p");
    this.reading.className = "probe__measure-reading";
    this.reading.hidden = true;
    this.detail = document.createElement("p");
    this.detail.className = "probe__status-detail";
    this.detail.hidden = true;
    this.measure.append(measureSummary, this.reading, this.detail);

    // Drawn regions only. A point or a searched place leaves it hidden, so
    // those charts keep the height they had before this action existed.
    this.closeUpBtn = document.createElement("button");
    this.closeUpBtn.type = "button";
    this.closeUpBtn.className = "probe__closeup";
    this.closeUpBtn.textContent = "See this area close up";
    this.closeUpBtn.hidden = true;
    this.closeUpBtn.addEventListener("click", () => {
      this.closeUpHandler?.();
    });
    this.regionActions.append(
      this.regionAgain,
      this.closeUpBtn,
      this.chartToggle
    );
    this.regionBlock.append(
      this.regionPlace,
      this.regionSize,
      this.regionSentence,
      this.regionActions
    );

    // On a phone the open chart covers the close-up. This chip is the way
    // back to the chart once that photo is what the screen is for.
    this.photoChip = document.createElement("button");
    this.photoChip.type = "button";
    this.photoChip.className = "probe__photo-chip";
    this.photoChip.hidden = true;
    this.photoChip.textContent = "Chart";
    this.photoChip.addEventListener("click", () => this.unfoldPhoto());

    const footer = document.createElement("div");
    footer.className = "probe__footer";

    this.downloadBtn = document.createElement("button");
    this.downloadBtn.type = "button";
    this.downloadBtn.className = "probe__download";
    this.downloadBtn.textContent = "Download CSV";
    this.downloadBtn.disabled = true;
    this.downloadBtn.addEventListener("click", () => this.downloadCsv());

    this.copyBtn = document.createElement("button");
    this.copyBtn.type = "button";
    this.copyBtn.className = "probe__download";
    this.copyBtn.textContent = "Copy CSV";
    this.copyBtn.disabled = true;
    this.copyBtn.addEventListener("click", () => this.copyCsv());

    const caveat = document.createElement("p");
    caveat.className = "probe__caveat";
    caveat.textContent = "A rough reading from the colors on the map.";

    footer.append(this.downloadBtn, this.copyBtn, caveat);

    this.root.append(
      header,
      this.regionBlock,
      options,
      this.canvas,
      this.tip,
      statusRow,
      this.measure,
      footer,
      this.photoChip
    );
    this.reflectToggles();
    watchPhoneProbeChart();
  }

  get isOpen(): boolean {
    return this.root.classList.contains("is-open");
  }

  /** The active sampling mode (sticky across probes). */
  get mode(): PanelMode {
    return this.modeValue;
  }

  /**
   * Show/hide the Point/Area sampling toggle. Drawn-region charts hide it —
   * their sampling footprint is the drawn box, not a mode.
   */
  setModeToggleVisible(visible: boolean): void {
    this.modeSegment.hidden = !visible;
  }

  /**
   * Show "See this area close up" for a drawn box, or hide it.
   * A null action is a point probe or a searched place: those do not drape
   * a close-up photo.
   */
  setCloseUp(action: (() => void) | null): void {
    this.closeUpHandler = action;
    this.closeUpBtn.hidden = action === null;
  }

  /**
   * Fold the chart to a small chip, so a close-up photo is not hidden
   * behind it. A tap on the chip opens the chart again.
   */
  foldForPhoto(): void {
    if (!this.isOpen) return;
    const name = this.title.textContent?.trim() || "Chart";
    this.photoChip.textContent = `${name} chart`;
    this.photoChip.hidden = false;
    this.root.classList.add("is-photo-chip");
  }

  /** Open the chart again after a close-up chip. */
  unfoldPhoto(): void {
    this.root.classList.remove("is-photo-chip");
    this.photoChip.hidden = true;
  }

  /**
   * Put the drawn-area answer at the top of this card: place, size,
   * one sentence, and Draw again. One Close stays on the header.
   */
  setRegionSummary(
    place: string,
    size: string,
    sentence: string,
    onDrawAgain: () => void,
    namedSample = false
  ): void {
    this.regionAgainHandler = onDrawAgain;
    this.regionPlace.textContent = place;
    this.regionSize.textContent = size;
    this.regionSentence.textContent = sentence;
    this.regionBlock.hidden = false;
    this.root.classList.add("is-region-summary");
    this.root.classList.toggle("is-named-sample", namedSample);
    if (namedSample) this.subtitle.textContent = place;
    this.subtitle.hidden = false;
    const phone = window.matchMedia(
      "(max-width: 540px), (max-height: 460px)"
    ).matches;
    this.chartToggle.hidden = !phone;
    if (phone) this.foldChart();
    else this.unfoldChart();
  }

  setRegionSentence(sentence: string): void {
    if (this.regionBlock.hidden) return;
    this.regionSentence.textContent = sentence;
  }

  clearRegionSummary(): void {
    this.regionAgainHandler = null;
    this.regionBlock.hidden = true;
    this.chartToggle.hidden = true;
    this.root.classList.remove(
      "is-region-summary",
      "is-chart-folded",
      "is-named-sample"
    );
    this.subtitle.hidden = false;
    this.chartToggle.textContent = "See the chart";
  }

  private toggleChartFold(): void {
    if (this.root.classList.contains("is-chart-folded")) this.unfoldChart();
    else this.foldChart();
  }

  private foldChart(): void {
    this.root.classList.add("is-chart-folded");
    this.chartToggle.textContent = "See the chart";
    this.chartToggle.setAttribute("aria-expanded", "false");
  }

  private unfoldChart(): void {
    this.root.classList.remove("is-chart-folded");
    this.chartToggle.textContent = "Hide the chart";
    this.chartToggle.setAttribute("aria-expanded", "true");
  }

  /** Open (or refocus) the panel for a new probe. */
  open(layerLabel: string, locationText: string): void {
    this.title.textContent = layerLabel;
    this.subtitle.textContent = locationText;
    this.months = [];
    this.values = [];
    this.csv = undefined;
    this.downloadBtn.disabled = true;
    this.copyBtn.disabled = true;
    this.copyBtn.textContent = "Copy CSV";
    this.setCloseUp(null);
    this.clearRegionSummary();
    this.unfoldPhoto();
    this.setStatus(CHECKING_PAST_YEARS, { busy: true });
    // Remember the opener once per opening, not per re-probe: switching mode
    // re-opens the panel for the same visit, and by then focus is on the mode
    // button inside it — which would make the panel its own opener.
    if (!this.isOpen) {
      this.opener =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    }
    this.root.classList.add("is-open");
    this.root.setAttribute("aria-hidden", "false");
    this.draw();
  }

  /**
   * Close the panel. `restoreFocus` hands focus back to whatever opened it, and
   * belongs to the gestures that dismiss the panel *itself* — its close button
   * and Escape. The programmatic closes (switching layer, taking a search
   * result) pass nothing: focus is on the control the user actually used, and
   * pulling it to the globe would undo their own gesture.
   */
  close({ restoreFocus = false }: { restoreFocus?: boolean } = {}): void {
    if (!this.isOpen) return;
    // Only reclaim focus we are about to destroy. An outside pointerdown is
    // already on its way to focusing its own target; stealing it back would
    // fight the user.
    const hadFocusInside = this.root.contains(document.activeElement);
    this.root.classList.remove("is-open");
    this.root.setAttribute("aria-hidden", "true");
    this.clearRegionSummary();
    this.unfoldPhoto();
    this.setBusy(false);
    this.tip.hidden = true;
    if (restoreFocus && hadFocusInside) this.opener?.focus();
    this.opener = null;
  }

  /** The panel dismissing itself — close button and Escape share this path. */
  private dismiss(): void {
    this.close({ restoreFocus: true });
    this.onClose?.();
  }

  private setBusy(on: boolean): void {
    this.orb.canvas.hidden = !on;
    if (on) this.orb.start();
    else this.orb.stop();
  }

  /**
   * Write the status line, and say whether the write is worth announcing.
   *
   * The line is one element carrying two different kinds of message: the
   * settled result, with its provenance and uncertainty clauses, and — while a
   * long record streams in — a per-month progress counter. `onProgress` fires
   * once per month, so a 316-month record wrote 316 times into a region marked
   * `aria-live="polite"`. Polite announcements QUEUE rather than replace, so a
   * screen reader read "Sampling 1 of 316 months" through "Sampling 316 of 316
   * months" one after another, and the answer the reader actually probed for
   * arrived at the back of that queue.
   *
   * The counter is a sighted affordance: it says the panel is alive, which a
   * reader who cannot see it learns from the "Checking past years…" that opens the run and
   * from the result that ends it. So progress writes set `aria-live="off"` —
   * the ARIA value that means exactly "update this without announcing it" — and
   * every other write restores `polite`. The attribute is set BEFORE the text
   * because politeness is read when the mutation is processed, not when the
   * region was registered.
   *
   * The visible text is unchanged at every step, and so is the DOM: no node is
   * added, hidden, or duplicated, so nothing here can move a pixel of the HUD.
   */
  setStatus(
    text: string,
    options?: { announce?: boolean; busy?: boolean }
  ): void {
    const live = options?.announce === false ? "off" : "polite";
    // Rewriting the same sentence announces it again. The opening line is
    // spoken once, and a later progress write that still says the same
    // words stays silent.
    if (
      this.status.textContent === text &&
      this.status.getAttribute("aria-live") === live
    ) {
      this.setBusy(options?.busy === true);
      return;
    }
    // A live region announces a text change. Rewriting aria-live with the
    // value it already has is a second mutation of the same sentence, and
    // the opening line would be spoken twice.
    if (this.status.getAttribute("aria-live") !== live) {
      this.status.setAttribute("aria-live", live);
    }
    this.status.textContent = text;
    // Busy is a property of the line, not a separate state to keep in step:
    // the sampling lines pass it, and anything else written here (the reading,
    // a failure, a domain note) ends the work by the same stroke.
    this.setBusy(options?.busy === true);
    // Every caller of this method writes a message that stands alone — the
    // opening "Checking past years…", a chunk-load failure, a domain note for an empty
    // record. None of them has a trailing half, so any detail left over from a
    // previous probe would now be attached to the wrong reading.
    this.setDetail("");
    this.setReading("");
  }

  /**
   * The method notes inside "How this is measured".
   *
   * Not a live region. A clause that lands a moment later must not be spoken
   * again. The spoken line is the plain summary from `writeSummary`. The
   * segment order here is the array in `finish()`, unaltered. Hidden while
   * empty, so a loading line or an empty record does not grow the card.
   */
  private setDetail(text: string): void {
    this.detail.textContent = text;
    this.syncMeasure();
  }

  /** The precise min, mean, and max. Same disclosure as the method notes. */
  private setReading(text: string): void {
    this.reading.textContent = text;
    this.syncMeasure();
  }

  /**
   * The disclosure stays closed until a reader opens it. It is hidden while
   * both paragraphs are empty, which is every message that is not a finished
   * chart.
   */
  private syncMeasure(): void {
    const notes = (this.detail.textContent ?? "").length > 0;
    const reading = (this.reading.textContent ?? "").length > 0;
    this.detail.hidden = !notes;
    this.reading.hidden = !reading;
    const show = notes || reading;
    this.measure.hidden = !show;
    if (!show) this.measure.open = false;
  }

  /** The plain line under the chart. Does not touch the scientific notes. */
  private writeSummary(): void {
    const scale = this.scale;
    if (!scale || this.months.length === 0) return;
    const line = historySummaryLine({
      months: this.months,
      gradients: this.values,
      scale,
      layerId: this.context?.layerId,
      view: this.view,
      missingFromNasa: this.gapMonths,
    });
    if (!line) return;
    this.status.setAttribute("aria-live", "polite");
    this.status.textContent = line;
    this.setBusy(false);
  }

  /** Provide the full month range up front; values stream in via setValue. */
  beginSeries(
    months: YearMonth[],
    scale: ProbeScale,
    // Identifies what is being charted, for layer-specific summaries. A drawn
    // region carries no latitude: its mean spans locations that need not share
    // a hemisphere or a seasonal cycle.
    context?: ProbeSeriesContext
  ): void {
    this.months = months;
    this.values = new Array(months.length).fill(null);
    this.scale = scale;
    this.context = context;
    this.seriesToken++;
    this.draw();
  }

  setValue(index: number, value: number | null): void {
    this.values[index] = value;
  }

  /** Redraw the chart (call at progress intervals, not per-value). */
  refresh(): void {
    this.draw();
  }

  /**
   * Sampling finished: show summary stats and enable CSV download.
   *
   * `emptySeriesNote`, when supplied, replaces the bare "no data" line for a
   * record that came back empty — see lib/atmosphereProbeDomain.ts. A product
   * defined over land only has no value over open water by construction, and
   * saying "no data" there reports a domain boundary as a retrieval failure.
   * The replacement is `lib/probeAbsenceStatus.ts`, which also fixes where the
   * two notes rank: this line long said "replaces" while the code joined them,
   * so the sentence a domain note exists to correct led the note correcting it.
   *
   * `spatialSupportNote`, when supplied, says what share of an averaged
   * footprint actually returned data — see lib/marineAveragedSstSupport.ts.
   * The header names the box that was drawn; the mean covers only the pixels
   * inside it that carried a value, and those are not the same thing whenever
   * the footprint straddles the product's domain. Callers pass null for the
   * ordinary case, so a fully sampled footprint reads exactly as before.
   *
   * `averagedFootprint` names which averaged footprint produced the series, or
   * null for a point probe. It is passed explicitly rather than read from
   * `mode` because a drawn region hides the Point/Area toggle, so the panel's
   * own mode does not describe how a region series was combined. See
   * lib/marineAveragedSstCensoring.ts: the SST end-cap screen is exact over a
   * point probe's median but blind inside an averaged mean.
   */
  finish(
    csv: () => string,
    filename: string,
    emptySeriesNote?: string | null,
    spatialSupportNote?: string | null,
    averagedFootprint?: MarineAveragedSstFootprint | null,
    /**
     * Per-month usable share of the sampled footprint, when the mode measures
     * one. Null for a point probe, whose value is a median of a tight pixel
     * block rather than a footprint mean — the same reason every other
     * share-dependent note on this panel is silent for a point.
     */
    validFractions?: (number | null)[] | null
  ): void {
    this.validFractions = validFractions ?? null;
    this.csv = csv;
    this.csvFilename = filename;
    this.downloadBtn.disabled = false;
    this.copyBtn.disabled = false;
    this.draw();

    const stats = seriesStats(this.values);
    if (!stats || !this.scale) {
      // An averaged footprint that returned nothing is not "no data at this
      // point" — there was no point — and a domain note replaces that sentence
      // outright rather than trailing it. See lib/probeAbsenceStatus.ts.
      this.setStatus(
        probeAbsenceStatusLine(spatialSupportNote, emptySeriesNote)
      );
      return;
    }
    const s = this.scale;
    const fmt = (t: number): string => formatProbeValue(scaleValue(t, s), s);
    // Trend runs on physical values (slope in scale units/year), not the
    // 0..1 gradient positions the chart stores.
    const physical = this.values.map((v) =>
      v === null ? null : scaleValue(v, s)
    );
    const trend = trendSummary(this.months, physical, s);
    // Each clause below is silent unless its own layer and record conditions
    // hold — every one returns "" or null otherwise, so an ordinary readout is
    // unchanged and only the applicable clauses reach the line. Each module's
    // own doc comment carries the full argument and its citations; the notes
    // here say only why the call sits where it does.
    //
    // Two accuracy claims, both needed: the quantization step is how finely a
    // gradient position resolves, the measured inversion RMSE whether that
    // position lands on the right value — for SST the second is ~17x the first.
    // Three modules can state that second one, exclusive by construction — each
    // is silent exactly when another speaks — so the line holds ONE accuracy
    // slot: pooled RMSE, else an uncalibrated index's fidelity, else SST's band.
    const inversionAccuracy = this.context
      ? probeInversionAccuracy(this.context.layerId, s)
      : null;
    const wholeRampAccuracy = inversionAccuracy
      ? inversionAccuracyClause(inversionAccuracy) ||
        uncalibratedVegetationAccuracyClause(
          inversionAccuracy.layerId,
          inversionAccuracy.status
        ) ||
        ""
      : "";
    // NASA's SST colormap ends in two OPEN caps, and the months landing in them
    // are the ones that set the extremes, so min, mean and max can be one-sided
    // bounds. The trend rides inside the same clause: it is fitted over the very
    // same series, and an enumeration naming only the three extremes reads as a
    // claim that it escaped the caps. Merged, the caps are described once under
    // the one `source …` attribution all four statistics share.
    const sstCensoring = probeSstExtremeCensoring(
      this.context?.layerId,
      physical
    );
    const sstCensoringClause = sstExtremeCensoringClause(
      sstCensoring,
      sstTrendCensored(probeSstTrendCensoring(sstCensoring, trend))
    );
    // SST's error is not uniform across its ramp (2.8 °C below ~4 °C against
    // 0.1–0.4 °C elsewhere), so a polar reading takes the band figure, which
    // absorbs the pooled clause it corrects rather than printing that ± twice.
    // After the ramp screen: a capped month is always inside this band, and an
    // unqualified ± must not stand over rows whose cold-side error is unbounded.
    const accuracy =
      sstColdEndAccuracyClause(
        probeSstColdEndAccuracy(this.context?.layerId, physical, sstCensoring),
        wholeRampAccuracy
      ) || wholeRampAccuracy;
    // That screen reads the CHARTED values — exact for a point probe, blind on
    // an averaged one, whose value is a mean of per-pixel decodes and so lands
    // inside the finite ramp even when it holds capped pixels. No direction is
    // claimable, only that an unmarked averaged value is not an uncensored one.
    const sstAveragedCensoring = averagedSstCensoringNote(
      averagedFootprint,
      sstCensoring
    );
    // Ramp censoring says which statistics are bounds, not which water or which
    // moments they describe: the cited product composites Aqua's daytime
    // overpass on cloud-screened days only, so this is not a monthly-mean SST.
    const sstSamplingGate = probeSstSamplingGateClause(
      this.context?.layerId,
      stats.count > 0
    );
    // The denominator is the *distributed* record, not the calendar span —
    // monthRangeForLayer drops declared distribution gaps, so a full read prints
    // "M of M months" while months inside the span carry no composite at all.
    const gaps = probeRecordGaps(this.context?.layerId, this.months);
    this.gapMonths = gaps.months;
    const recordGapsClause = probeRecordGapsClause(gaps);
    // The aerosol colormap's final bin is `≥ 0.900` and dust and smoke columns
    // routinely sit above it, so max — and, with no opposing cap, mean — are
    // one-sided bounds. Its min stays two-sided (the ramp closes at 0 and AOD
    // cannot be negative), which is why the prefix is asked per statistic.
    const aerosolCensoring = probeAerosolCeilingCensoring(
      this.context?.layerId,
      physical
    );
    // Takes the trend for the reason the SST clause does — it qualifies the
    // trend printed above, so it must know whether one was fitted — and stops
    // the direction there, for the same reason.
    const aerosolCensoringClause = aerosolCeilingCensoringClause(
      aerosolCensoring,
      trend
    );
    // Same averaged-footprint blind spot as SST's, but worse and one-sided:
    // averaging dilutes exactly the plumes the cap marks, so absence says less
    // the bigger the box — while a capped pixel always averages in below the
    // loading it had, because this ramp is open at one end only.
    const aerosolAveragedCensoring = averagedAerosolCensoringNote(
      averagedFootprint,
      aerosolCensoring
    );
    // LST renders MODIS/Terra's DAYTIME composite: mid-morning overpass,
    // clear-sky days only, and a radiometric skin temperature — not the 2 m air
    // temperature offered as a sibling layer, which the same point can be probed
    // on and set side by side without the numbers saying they differ.
    const lstSamplingGate = probeLstSamplingGateClause(
      this.context?.layerId,
      stats.count > 0
    );
    // GIBS closes LST's 200.0–350.0 K legend with a catch-all colour at each
    // end, and — unlike the MERRA-2 air-temperature caps, far enough off-ramp to
    // be rejected — these sit 3–4 RGB units from their adjacent finite bins, so
    // a capped pixel decodes into the terminal bin and prints as a number.
    const lstCensoring = probeLstExtremeCensoring(
      this.context?.layerId,
      physical
    );
    const lstCensoringClause = lstExtremeCensoringClause(lstCensoring);
    // The same averaged-footprint blind spot the two siblings above already
    // correct, and the last of the three capped ramps still missing it: the
    // screen above reads the CHARTED value, a median in point mode but a mean
    // of per-pixel decodes on an area, which lands inside the finite ramp even
    // when the footprint held capped ground. Both caps being open leaves the
    // direction unclaimable, as on the marine ramp and unlike aerosol's.
    const lstAveragedCensoring = averagedLstCensoringNote(
      averagedFootprint,
      lstCensoring
    );
    // The vegetation indices are the sharper case: their monthly value is not an
    // average at all. Only clear, sunlit, snow-free views are eligible, and each
    // window is reduced by a constrained-view MAXIMUM-value composite. So the
    // mean averages selected within-month states. Only NDVI's value carries the
    // not-below-their-average inequality — EVI merely rides the NDVI selection.
    const vegetationSamplingGate = probeVegetationSamplingGateClause(
      this.context?.layerId,
      stats.count > 0
    );
    // At most one of the three ramps can apply — a series belongs to one layer
    // — so the first non-empty prefix is the whole answer.
    const boundPrefix = (statistic: "min" | "mean" | "max"): string =>
      sstExtremeBoundPrefix(sstCensoring, statistic) ||
      aerosolCeilingBoundPrefix(aerosolCensoring, statistic) ||
      lstExtremeBoundPrefix(lstCensoring, statistic);
    // The trend is seasonally corrected; the mean beside it is not, so an
    // unevenly spread record biases it. Computed after the ramp screens because
    // the balanced mean it prints is reduced from the same possibly-capped
    // series, and must carry the same inequality the mean already does rather
    // than stand unqualified between two marked extremes. The offset itself
    // takes none: both means are bounds over the same months.
    const seasonal = seasonalSamplingClause(
      seasonalSamplingBalance(this.months, physical),
      s,
      boundPrefix("mean")
    );
    // The reading first, then its accuracy, then what the product's caps and
    // observing system do to it.
    //
    // Those are two paragraphs rather than one, and the boundary is exactly the
    // one this comment already drew: the reading is what the user probed for
    // and is all that gets announced, everything from the accuracy onward
    // qualifies it. Order within each half, and every word of every clause, is
    // unchanged — the split is where the array was always documented to hinge.
    const reading = joinSegments(
      `${stats.count} of ${this.months.length} months`,
      recordGapsClause,
      `min ${boundPrefix("min")}${fmt(stats.min)}`,
      `mean ${boundPrefix("mean")}${fmt(stats.mean)}`,
      `max ${boundPrefix("max")}${fmt(stats.max)}`
    );
    const detail = joinSegments(
      `${uncertaintyText(s)} per value`,
      accuracy,
      trendClause(trend),
      seasonal,
      sstCensoringClause,
      sstAveragedCensoring,
      sstSamplingGate,
      lstSamplingGate,
      lstCensoringClause,
      lstAveragedCensoring,
      vegetationSamplingGate,
      aerosolCensoringClause,
      aerosolAveragedCensoring,
      spatialSupportNote
    );
    this.writeSummary();
    this.setReading(reading);
    this.setDetail(detail);
    // The lazily-loaded clauses land a moment later and each re-composes the
    // trailing half from the same base, so they extend the detail rather than
    // the reading — and, since detail is not a live region, without re-reading
    // the whole readout aloud every time one arrives.
    this.appendVegetationRecord(detail, physical);
    this.appendPrecipitationCycle(detail, physical);
    this.appendAerosolObservingEpoch(detail, trend);
    this.appendSoilMoistureStanding(detail, physical);
    this.appendSnowCoverStanding(detail, physical);
  }

  /**
   * Append the one fact the snow status line has never carried: whether the
   * month on screen set a new same-calendar-month snow record here, and by how
   * much it beat the month that held it.
   *
   * Everything the panel already prints for snow is climatology — the returned
   * month count, the record's min, mean and max, the per-value uncertainty, the
   * accuracy, the seasonally corrected trend, the spatial-support note — and
   * none of it says anything about the probed month itself. The `max` beside it
   * looks like it should: it does not, because it is the high across all twelve
   * calendar months at once, so in a seasonal place it is just the mid-winter
   * peak and a record-setting May beats nothing on screen.
   *
   * Only the SNOWIEST standing is appended, and the reason is a property of the
   * imagery rather than a preference: GIBS draws percent 0 as transparent, so a
   * snow-free month is never drawn, inverts to null, and drops out of the
   * record. The retained years are therefore biased upward, which makes a
   * low-snow standing (and the empirical rank built from the same samples)
   * unreportable, while leaving the maximum — and the margin to it — untouched.
   * probeSnowCoverStanding.ts carries the argument in full.
   *
   * Loaded on demand for the reason the four clauses above are: the
   * same-calendar-month baseline machinery is dead weight on every other layer,
   * and the status line already fills in progressively. A newer series
   * invalidates an in-flight load.
   *
   * This cannot race any clause above: that set is NDVI-only,
   * precipitation-only, aerosol-only and soil-only and this one snow-only, so at
   * most one of the five ever rebuilds the line from `stat`.
   */
  private appendSnowCoverStanding(
    detail: string,
    physical: (number | null)[]
  ): void {
    const context = this.context;
    if (!context) return;
    const scale = this.scale;
    if (!scale) return;
    const months = this.months;
    // A point probe measures no footprint share, and snow's baseline treats an
    // absent share as "none was supplied" rather than as failing the coverage
    // floor, so unlike the soil clause this one is not gated on having them.
    const shares = this.validFractions;
    // Derived HERE rather than inside the lazy module: `probe.ts` is already in
    // the eager bundle for this panel, while importing it from the lazy chunk
    // re-factors Rollup's shared chunks and pushes ~1.9 kB into the entry.
    const precision = {
      resolution: quantizationStep(scale),
      decimals: csvDecimals(scale),
      unit: scale.unit,
    };
    const token = this.seriesToken;
    void import("../lib/probeSnowCoverStanding")
      .then(({ probeSnowCoverRecordMargin, snowCoverStandingClause }) => {
        if (token !== this.seriesToken) return; // superseded by a newer probe
        const clause = snowCoverStandingClause(
          probeSnowCoverRecordMargin(context.layerId, months, physical, shares),
          precision
        );
        if (!clause) return;
        this.setDetail(joinSegments(detail, clause));
      })
      .catch(() => {
        // A failed chunk load must leave the stats already on screen intact.
      });
  }

  /**
   * Append where the probe's latest observed month stands against the same
   * calendar month in the other years the probe sampled.
   *
   * The panel already prints the record's min, mean, max and trend, but column
   * soil water carries a large seasonal cycle, so a whole-record mean is not
   * the comparison that says whether the latest month's ground is ordinary for
   * that place at that time of year. `soilMoisturePercentile.ts` derives that
   * rank against the same calendar month only, which is the comparison that
   * holds; nothing had ever called it.
   *
   * When that month sets a new same-month record the clause also says by how
   * much, and over which year. The rank alone cannot: an empirical percentile
   * saturates at the edge of its own sample, so every record-setting month
   * reads identically whether it undercut the prior low by a hair or by half
   * the record's spread.
   *
   * Loaded on demand for the reason the three clauses above are — the seasonal
   * baseline machinery is dead weight on every other layer, and the status line
   * already fills in progressively. A newer series invalidates an in-flight
   * load.
   *
   * This cannot race any clause above: that set is NDVI-only,
   * precipitation-only and aerosol-only and this one soil-only, so at most one
   * of the four ever rebuilds the line from `stat`.
   */
  private appendSoilMoistureStanding(
    detail: string,
    physical: (number | null)[]
  ): void {
    const context = this.context;
    if (!context) return;
    const months = this.months;
    const shares = this.validFractions;
    if (!shares) return; // a point probe measures no footprint share
    const scale = this.scale;
    if (!scale) return;
    // Derived HERE rather than inside the lazy module: `probe.ts` is already in
    // the eager bundle for this panel, while importing it from the lazy chunk
    // re-factors Rollup's shared chunks and pushes ~1.9 kB into the entry.
    const precision = {
      resolution: quantizationStep(scale),
      decimals: csvDecimals(scale),
      unit: scale.unit,
    };
    const token = this.seriesToken;
    void import("../lib/probeSoilMoistureStanding")
      .then(
        ({
          probeSoilMoistureStanding,
          probeSoilMoistureRecordMargin,
          soilMoistureStandingClause,
        }) => {
          if (token !== this.seriesToken) return; // superseded by a newer probe
          const clause = soilMoistureStandingClause(
            probeSoilMoistureStanding(
              context.layerId,
              months,
              physical,
              shares
            ),
            probeSoilMoistureRecordMargin(
              context.layerId,
              months,
              physical,
              shares
            ),
            precision
          );
          if (!clause) return;
          this.setDetail(joinSegments(detail, clause));
        }
      )
      .catch(() => {
        // A failed chunk load must leave the stats already on screen intact.
      });
  }

  /**
   * Append the vegetation-index calendar-timing clause: which month held each
   * year's highest NDVI, how tightly that recurs, and — each only when it is
   * not already true of the whole record — whether that month led the tally
   * outright or shared the lead with another, how many of the probed years
   * actually summarized rather than dropping out, how often that peak was
   * actually flanked by observed months rather than by a MOD13A3 gap, how
   * often it was tied with another month rather than held alone, and whether
   * the year's greenness massed near one month at all. The NDVI phenology
   * helpers pull in per-year summarization and circular statistics, so they
   * load on demand rather than riding in the entry chunk; the clause lands a
   * moment after the stats, which the status line already fills in
   * progressively. A newer series invalidates an in-flight load.
   *
   * A second clause rides the same load: where the latest observed month's own
   * NDVI stands against the same calendar month in the other years the probe
   * sampled. The timing clauses above say *when* a year tends to green up and
   * the stats beside them summarize the whole record, so nothing on the panel
   * answers whether the month on screen is ordinary for that place at that time
   * of year — and NDVI's seasonal amplitude varies so much by land cover that
   * the whole-record mean cannot stand in for it.
   *
   * Both clauses are built and set in ONE pass for a reason: the four lazy
   * appends are mutually exclusive because each gates on a different layer, and
   * a second NDVI append rebuilding the line from the same captured `stat`
   * would clobber whichever of the two resolved first. Neither import can
   * reject the pair — each is caught into a null — so a chunk that fails to
   * load costs only its own clause.
   */
  private appendVegetationRecord(
    detail: string,
    physical: (number | null)[]
  ): void {
    const context = this.context;
    // A drawn region has no single latitude, so its seasonal timing is
    // undefined — skip the clause rather than pick a hemisphere.
    const latitude = context?.latitude;
    if (!context || latitude === undefined) return;
    const months = this.months;
    const shares = this.validFractions;
    const scale = this.scale;
    const token = this.seriesToken;
    // Derived HERE rather than inside the lazy module, for the reason spelled
    // out on `appendSoilMoistureStanding`: importing `probe.ts` from the lazy
    // chunk re-factors Rollup's shared chunks and pushes weight into the entry.
    const precision =
      scale === undefined
        ? null
        : {
            resolution: quantizationStep(scale),
            decimals: csvDecimals(scale),
            unit: scale.unit,
          };
    // The seasonal rank screens every observation on its usable footprint
    // share, so a mode that measures none cannot be ranked and does not pay for
    // the chunk.
    const standingModule = shares
      ? import("../lib/probeNdviSeasonalStanding").catch(() => null)
      : Promise.resolve(null);
    void Promise.all([
      import("../lib/probePeakGreenness").catch(() => null),
      standingModule,
    ])
      .then(([timingModule, standing]) => {
        if (token !== this.seriesToken) return; // superseded by a newer probe
        const parts = timingModule
          ? this.peakGreennessParts(
              timingModule,
              context.layerId,
              physical,
              latitude
            )
          : [];
        if (standing && shares) {
          parts.push(
            standing.ndviSeasonalStandingClause(
              standing.probeNdviSeasonalStanding(
                context.layerId,
                months,
                physical,
                shares,
                latitude
              ),
              precision
            )
          );
        }
        const clauses = parts.filter(Boolean);
        if (clauses.length === 0) return;
        this.setDetail(joinSegments(detail, ...clauses));
      })
      .catch(() => {
        // A failed chunk load must leave the stats already on screen intact.
      });
  }

  /**
   * The calendar-timing clauses for one NDVI series, in the order they read.
   * Split out of the append above so the seasonal rank can join them in a
   * single `setStatus` without either half having to know about the other.
   */
  private peakGreennessParts(
    module: typeof import("../lib/probePeakGreenness"),
    layerId: LayerId,
    physical: (number | null)[],
    latitude: number
  ): (string | null)[] {
    const months = this.months;
    const {
      dominantMonthTieClause,
      peakGreennessClause,
      peakSupportClause,
      peakTieClause,
      peakYearCoverageClause,
      probePeakGreennessTiming,
      probePeakSupport,
      probeSeasonalConcentration,
      seasonalConcentrationClause,
    } = module;
    const timing = probePeakGreennessTiming(
      layerId,
      months,
      physical,
      latitude
    );
    const clause = peakGreennessClause(timing);
    // Every clause below qualifies that one, so none of them stands without it.
    if (!clause) return [];
    // Whether the named month leads the tally outright or merely shares the
    // lead — the count beside it cannot say which, since it never reports
    // whether another month reached the same total. Silent for a decisive
    // record, so only a shared lead pays for the qualification.
    const modalTie = dominantMonthTieClause(timing);
    // How much of the probed record stood behind that month, and over which
    // years: the clause's own denominator counts only the years that
    // summarized, so a record that mostly dropped out reads like a short but
    // complete one. Silent when every supplied year contributed, so a full
    // record adds no status-line text.
    const yearCoverage = peakYearCoverageClause(timing);
    // How firmly the sampled months stand behind that modal peak month. Silent
    // unless some year's peak sits beside a gap or on the calendar-year edge,
    // so a clean record adds no status-line text.
    const support = peakSupportClause(
      timing,
      probePeakSupport(layerId, months, physical, latitude)
    );
    // Whether the named month was the year's peak on its own. Also silent by
    // default, so only a record that actually plateaued pays for the
    // qualification.
    const tied = peakTieClause(timing);
    // Whether the year's greenness massed near one month or sat spread around
    // the calendar with that month merely topping it. Silent for a firmly
    // seasonal record, so only a diffuse one pays for the clause.
    const concentration = seasonalConcentrationClause(
      timing,
      probeSeasonalConcentration(layerId, months, physical, latitude)
    );
    return [clause, modalTie, yearCoverage, support, tied, concentration];
  }

  /**
   * Append the precipitation calendar clause: which calendar month of the
   * probed record holds the most water on average, which the least, and the
   * depth between the two. The stats above summarize the record as a whole and
   * say nothing seasonal — worse, the trend beside them is deliberately
   * seasonally corrected, so it removes exactly this signal — while a monsoonal
   * site and an evenly-watered one with the same mean print identically today.
   *
   * It also appends where the probed month itself stands against the same
   * calendar month in the other years the probe sampled — but only when that
   * month strictly beat every one of them, and only with a margin the probe
   * actually resolved. Every other reading on this line is climatology: the
   * cycle, the annual total, R and the dry-month run are all means and shapes
   * over the whole record, and the `max` in the stats above is the record's
   * high across all twelve calendar months at once, which in a seasonal place
   * is just the peak of the wet season and can never be beaten by a probed
   * dry-season month however extreme it was for the time of year.
   *
   * Loaded on demand for the same reason the greenness clause is: the cycle
   * pulls in per-calendar-month bucketing and the accumulation integrator, and
   * the status line already fills in progressively. A newer series invalidates
   * an in-flight load.
   *
   * This cannot race the greenness append: that clause is NDVI-only and this
   * one precipitation-only, so at most one of the two ever rebuilds the line
   * from `stat`. The record standing rides this SAME load rather than an append
   * of its own precisely so it cannot race the cycle either — two
   * precipitation-only appends would both rebuild from `stat` and the later one
   * would drop the earlier clause.
   */
  private appendPrecipitationCycle(
    detail: string,
    physical: (number | null)[]
  ): void {
    const context = this.context;
    if (!context) return;
    const months = this.months;
    const shares = this.validFractions;
    const scale = this.scale;
    // Derived HERE rather than inside the lazy module, for the reason the soil
    // append states: `probe.ts` is already eager for this panel, while importing
    // it from the lazy chunk re-factors Rollup's shared chunks and pushes ~1.9 kB
    // into the entry.
    const precision = scale
      ? {
          resolution: quantizationStep(scale),
          decimals: csvDecimals(scale),
          unit: scale.unit,
        }
      : null;
    const token = this.seriesToken;
    void import("../lib/probePrecipitationCycle")
      .then(
        ({
          describePrecipitationCycleDrySpell,
          precipitationCycleClause,
          precipitationRecordClause,
          probePrecipitationAnnualTotals,
          probePrecipitationCycle,
          probePrecipitationRecordMargin,
          probePrecipitationSeasonalTiming,
        }) => {
          if (token !== this.seriesToken) return; // superseded by a newer probe
          // The cycle is derived once: the dry-month sequence reads it rather
          // than the raw series, so a second pass over the months is not needed.
          const cycle = probePrecipitationCycle(
            context.layerId,
            months,
            physical
          );
          const clause = precipitationCycleClause(
            cycle,
            probePrecipitationSeasonalTiming(context.layerId, months, physical),
            describePrecipitationCycleDrySpell(cycle),
            probePrecipitationAnnualTotals(context.layerId, months, physical)
          );
          // Both readings ride this one load, so the record standing can never
          // race the cycle clause for the line: they are appended together, in
          // climatology-then-this-month order, and each is silent on its own
          // terms — a record with no cycle behind it still states its standing.
          const record = precipitationRecordClause(
            probePrecipitationRecordMargin(
              context.layerId,
              months,
              physical,
              shares
            ),
            precision
          );
          const appended = [clause, record].filter(Boolean).join(" · ");
          if (!appended) return;
          this.setDetail(joinSegments(detail, appended));
        }
      )
      .catch(() => {
        // A failed chunk load must leave the stats already on screen intact.
      });
  }

  /**
   * Append what the aerosol trend was fitted across.
   *
   * The caps clause above says which VALUES the colormap bounds; this is the
   * separate question of what the SERIES was observed by. MERRA-2 assimilates
   * aerosol optical depth from instruments that came and went, and the probe
   * enumerates aerosol from the layer's first published month in 1980, so
   * every aerosol reading fits its trend straight across the arrival of EOS:
   * before 2000 the only assimilated AOD was AVHRR retrieved over ocean,
   * leaving the column over land to the underlying model.
   *
   * Loaded on demand for the reason the two clauses above are — the epoch
   * table and its readout are dead weight on every other layer, and the status
   * line already fills in progressively. A newer series invalidates an
   * in-flight load.
   *
   * This cannot race either clause above: that pair is NDVI-only and
   * precipitation-only and this one aerosol-only, so at most one of the three
   * ever rebuilds the line from `stat`.
   */
  private appendAerosolObservingEpoch(
    detail: string,
    trend: Pick<TrendSummary, "testable">
  ): void {
    const context = this.context;
    if (!context) return;
    const months = this.months;
    const token = this.seriesToken;
    void import("../lib/aerosolObservingEpoch")
      .then(({ aerosolObservingEpochClause, probeAerosolObservingEpoch }) => {
        if (token !== this.seriesToken) return; // superseded by a newer probe
        const clause = aerosolObservingEpochClause(
          probeAerosolObservingEpoch(context.layerId, months),
          trend
        );
        if (!clause) return;
        this.setDetail(joinSegments(detail, clause));
      })
      .catch(() => {
        // A failed chunk load must leave the stats already on screen intact.
      });
  }

  // --- Toggles -----------------------------------------------------------------

  private buildSegment(
    label: string,
    entries: [string, string][],
    registry: Map<string, HTMLButtonElement>,
    onSelect: (key: string) => void
  ): HTMLElement {
    const group = document.createElement("div");
    group.className = "probe__segment";
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", label);
    for (const [key, text] of entries) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "probe__segment-btn";
      button.textContent = text;
      button.addEventListener("click", () => onSelect(key));
      registry.set(key, button);
      group.appendChild(button);
    }
    return group;
  }

  /**
   * Adopt a sampling mode without asking for a re-sample. The shared-link
   * restore knows the sender's mode before there is any series to re-run, and
   * runs the probe itself immediately after; going through `selectMode` would
   * fire a second sampling pass over the same point.
   */
  restoreMode(mode: PanelMode): void {
    if (mode === this.modeValue) return;
    this.modeValue = mode;
    this.reflectToggles();
  }

  private selectMode(mode: PanelMode): void {
    if (mode === this.modeValue) return;
    this.restoreMode(mode);
    this.onModeChange?.(mode); // the app re-runs sampling in the new mode
  }

  private selectView(view: ProbeView): void {
    if (view === this.view) return;
    this.view = view;
    this.reflectToggles();
    this.draw();
    if (this.csv) this.writeSummary();
  }

  private reflectToggles(): void {
    for (const [key, btn] of this.modeButtons) {
      btn.setAttribute("aria-pressed", String(key === this.modeValue));
    }
    for (const [key, btn] of this.viewButtons) {
      btn.setAttribute("aria-pressed", String(key === this.view));
    }
  }

  private downloadCsv(): void {
    if (!this.csv) return;
    const blob = new Blob([this.csv()], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = this.csvFilename;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  /**
   * Copy the same provenance-stamped CSV the download produces.
   *
   * Both outcomes need a voice, for the reason the share button and the
   * imagery-URL button already have one: a copy flips no state, so there is no
   * `aria-pressed` or value to ride on, and the clipboard writes silently.
   * The label swap is the only report either outcome gets, and a change to the
   * accessible name of the button already holding focus is not reliably
   * spoken — which leaves the failure in particular landing nowhere. A reader
   * who hears nothing cannot tell a copy that worked from one the browser
   * refused, and would paste whatever the clipboard held before.
   *
   * The failure names the way out rather than only the fault: unlike the other
   * two copies this one has no `window.prompt` fallback, because it does not
   * need one — `Download CSV` sits beside it, enabled from the same moment,
   * and delivers the identical bytes.
   */
  private copyCsv(): void {
    if (!this.csv) return;
    navigator.clipboard
      .writeText(this.csv())
      .then(() => {
        this.flashCopyLabel("Copied ✓");
        this.announce?.("Probe CSV copied");
      })
      // Clipboard access can be denied (permissions policy, insecure context).
      .catch(() => {
        this.flashCopyLabel("Copy failed");
        this.announce?.("Copy failed. Use Download CSV instead.");
      });
  }

  private flashCopyLabel(text: string): void {
    this.copyBtn.textContent = text;
    clearTimeout(this.copyResetTimer);
    this.copyResetTimer = setTimeout(() => {
      this.copyBtn.textContent = "Copy CSV";
    }, 1600);
  }

  // --- Chart -----------------------------------------------------------------

  private onChartHover(event: PointerEvent): void {
    const plot = this.plot;
    const scale = this.scale;
    const n = this.months.length;
    if (!plot || !scale || n < 2 || plot.plotW <= 0) {
      this.tip.hidden = true;
      return;
    }
    const rect = this.canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const t = (x - plot.padLeft) / plot.plotW;
    if (t < -0.02 || t > 1.02) {
      this.tip.hidden = true;
      return;
    }
    const index = Math.round(Math.min(1, Math.max(0, t)) * (n - 1));
    const month = this.months[index];
    if (!month) {
      this.tip.hidden = true;
      return;
    }
    this.tip.textContent = chartHoverText({
      month,
      gradient: plot.series[index] ?? null,
      scale,
      layerId: this.context?.layerId,
      view: this.view,
    });
    this.tip.hidden = false;
    const root = this.root.getBoundingClientRect();
    const width = Math.min(220, root.width - 16);
    let left = event.clientX - root.left + 12;
    let top = event.clientY - root.top - 34;
    if (left + width > root.width - 8) left = Math.max(8, left - width - 20);
    if (top < 8) top = event.clientY - root.top + 16;
    this.tip.style.left = `${left}px`;
    this.tip.style.top = `${top}px`;
    this.tip.style.maxWidth = `${width}px`;
  }

  private draw(): void {
    const styles = getComputedStyle(this.root);
    const accent = styles.getPropertyValue("--accent").trim() || "#4ea1ff";
    const fg = styles.getPropertyValue("--fg").trim() || "#e8eef7";

    const cssWidth = this.canvas.clientWidth || 340;
    const cssHeight = this.canvas.clientHeight || 150;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = cssWidth * dpr;
    this.canvas.height = cssHeight * dpr;
    const ctx = this.canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cssWidth, cssHeight);

    const n = this.months.length;
    ctx.font = '12px "Geist Variable", system-ui, sans-serif';

    // The plotted series and its 0..1 plot mapping. Values plot the gradient
    // position over the record's own range; anomalies plot on a symmetric
    // band around zero.
    const anomaly = this.view === "anomaly";
    const series = anomaly
      ? anomalySeries(this.months, this.values)
      : this.values;
    const { lo, hi } = anomaly ? { lo: 0, hi: 1 } : probePlotRange(series);
    let toPlot = (v: number): number => (v - lo) / (hi - lo);
    const scale = this.scale;
    const physicalAt = (t: number): number => {
      if (!scale) return t;
      if (!anomaly) return scaleValue(lo + t * (hi - lo), scale);
      const maxAbs = Math.max(
        0.05,
        ...series.filter((v): v is number => v !== null).map(Math.abs)
      );
      return (t * 2 - 1) * maxAbs * (scale.max - scale.min);
    };
    if (anomaly) {
      const maxAbs = Math.max(
        0.05,
        ...series.filter((v): v is number => v !== null).map(Math.abs)
      );
      toPlot = (v) => (v + maxAbs) / (2 * maxAbs);
    }
    const axisLabels = scale
      ? chartAxisTicks({
          values: [physicalAt(0), physicalAt(1 / 2), physicalAt(1)],
          scale,
          layerId: this.context?.layerId,
          view: anomaly ? "anomaly" : "values",
        })
      : ["", "", ""];
    const axisLabel = (t: number): string =>
      axisLabels[t === 0 ? 0 : t === 1 ? 2 : 1] ?? "";

    // The left margin fits the widest axis label.
    const labelWidth = Math.max(
      ...[0, 0.5, 1].map((t) => ctx.measureText(axisLabel(t)).width)
    );
    const pad = {
      left: Math.max(40, Math.ceil(labelWidth) + 8),
      right: 8,
      top: 8,
      bottom: 18,
    };
    const plotW = cssWidth - pad.left - pad.right;
    const plotH = cssHeight - pad.top - pad.bottom;

    // Axes & gridlines: bottom, middle (zero for anomalies), top.
    ctx.strokeStyle = fg;
    ctx.fillStyle = fg;
    for (const t of [0, 0.5, 1]) {
      const y = pad.top + (1 - t) * plotH;
      ctx.globalAlpha = anomaly && t === 0.5 ? 0.4 : 0.15;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();
      ctx.globalAlpha = 0.92;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(axisLabel(t), pad.left - 5, y);
    }
    this.plot = { padLeft: pad.left, plotW, series };

    // Year ticks: aim for ~6 labels across the record.
    if (n > 1) {
      const firstYear = this.months[0].year;
      const lastYear = this.months[n - 1].year;
      const step = Math.max(1, Math.ceil((lastYear - firstYear) / 6));
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (let year = firstYear; year <= lastYear; year++) {
        if ((year - firstYear) % step !== 0) continue;
        const index = this.months.findIndex((m) => m.year === year);
        if (index < 0) continue;
        const x = pad.left + (index / (n - 1)) * plotW;
        ctx.globalAlpha = 0.7;
        ctx.fillText(String(year), x, pad.top + plotH + 5);
        ctx.globalAlpha = 0.1;
        ctx.beginPath();
        ctx.moveTo(x, pad.top);
        ctx.lineTo(x, pad.top + plotH);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // The Sen's slope trend line + CI band, under the data line. Drawn only
    // for a significant, testable trend so no misleading line runs through
    // noise. Computed on the *plotted* series (gradient positions or anomaly
    // units), so the line matches the points regardless of view; the
    // seasonal Mann-Kendall p is scale-invariant, and subtracting a
    // per-season climatology (the anomaly view) leaves within-season ranks
    // and Sen's slope unchanged.
    if (n > 1 && this.scale) {
      this.drawTrend(ctx, series, toPlot, pad, plotW, plotH, n, accent);
    }

    // The series itself — line segments broken at no-data gaps.
    if (n > 1) {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.lineJoin = "round";
      let penDown = false;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const v = series[i];
        if (v === null) {
          penDown = false;
          continue;
        }
        const x = pad.left + (i / (n - 1)) * plotW;
        const y = pad.top + (1 - toPlot(v)) * plotH;
        if (penDown) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
        penDown = true;
      }
      ctx.stroke();
    }
  }

  /**
   * Overlay the Sen's slope line and its 95% CI band. The line is anchored
   * at the series' median point (median value at median time — the standard
   * Sen's-line intercept) and is straight in time; endpoints are clipped to
   * the plot so a steep slope can't paint outside the axes.
   */
  private drawTrend(
    ctx: CanvasRenderingContext2D,
    series: (number | null)[],
    toPlot: (v: number) => number,
    pad: { left: number; top: number; right: number; bottom: number },
    plotW: number,
    plotH: number,
    n: number,
    accent: string
  ): void {
    const scale = this.scale;
    if (!scale) return;
    const trend = trendSummary(this.months, series, scale);
    if (!trend.significant) return;

    const times = this.months.map((m) => m.year + (m.month - 1) / 12);
    const validV: number[] = [];
    const validT: number[] = [];
    for (let i = 0; i < n; i++) {
      if (series[i] !== null) {
        validV.push(series[i] as number);
        validT.push(times[i]);
      }
    }
    if (validV.length < 2) return;
    const med = (a: number[]): number => {
      const s = [...a].sort((x, y) => x - y);
      const m = Math.floor(s.length / 2);
      return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
    };
    const medT = med(validT);
    const medV = med(validV);

    // y (in plot pixels) of a line with the given per-year slope, evaluated
    // at plot index i (time linear in index for a contiguous monthly series).
    const yAt = (i: number, slopePerYear: number): number => {
      const v = medV + slopePerYear * (times[i] - medT);
      return pad.top + (1 - toPlot(v)) * plotH;
    };
    const x0 = pad.left;
    const x1 = pad.left + plotW;

    ctx.save();
    ctx.beginPath();
    ctx.rect(pad.left, pad.top, plotW, plotH);
    ctx.clip();

    // CI band between the lower- and upper-slope lines.
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(x0, yAt(0, trend.lowerPerYear));
    ctx.lineTo(x1, yAt(n - 1, trend.lowerPerYear));
    ctx.lineTo(x1, yAt(n - 1, trend.upperPerYear));
    ctx.lineTo(x0, yAt(0, trend.upperPerYear));
    ctx.closePath();
    ctx.fill();

    // The Sen's slope line itself — dashed, so it reads as a fit, not data.
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(x0, yAt(0, trend.slopePerYear));
    ctx.lineTo(x1, yAt(n - 1, trend.slopePerYear));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}
