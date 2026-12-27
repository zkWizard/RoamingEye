import {
  anomalySeries,
  scaleValue,
  seriesStats,
  type ProbeScale,
} from "./probe";
import type { LayerId, YearMonth } from "./timeline";

/**
 * Plain words for the history chart and the Draw region banner.
 * The CSV and the scientific notes keep their own terms.
 */

export const CHART_PLACE_LABELS = {
  point: "This spot",
  area: "Surrounding area",
} as const;

export const CHART_READING_LABELS = {
  values: "Actual level",
  anomaly: "Compared to usual",
} as const;

export const CHECKING_PAST_YEARS = "Checking past years…";

/**
 * The line under the chart while months are still arriving.
 *
 * The opening sentence stays put until a year has actually come back, so a
 * screen reader still hears it once. After that the sentence names the year
 * on the right edge, or says later years are still loading when the line has
 * not reached them yet. A year that failed is already settled, so the
 * sentence moves on to the year that is still open.
 */
export function historyProgressText(
  months: readonly { year: number }[],
  settled: readonly boolean[]
): string {
  const yearOrder: number[] = [];
  const rows = new Map<number, { total: number; done: number }>();
  for (let index = 0; index < months.length; index++) {
    const year = months[index].year;
    let row = rows.get(year);
    if (!row) {
      row = { total: 0, done: 0 };
      rows.set(year, row);
      yearOrder.push(year);
    }
    row.total += 1;
    if (settled[index]) row.done += 1;
  }
  const latest = yearOrder[yearOrder.length - 1];
  if (latest === undefined) return CHECKING_PAST_YEARS;

  let reached: number | undefined;
  for (const year of yearOrder) {
    const row = rows.get(year);
    if (row && row.done > 0) reached = year;
  }
  if (reached === undefined) return CHECKING_PAST_YEARS;

  const latestRow = rows.get(latest);
  if (!latestRow || latestRow.done === 0) {
    return `Checking past years, up to ${reached}. Later years are still loading.`;
  }

  let active: number | undefined;
  for (let i = yearOrder.length - 1; i >= 0; i--) {
    const year = yearOrder[i];
    const row = rows.get(year);
    if (row && row.done < row.total) {
      active = year;
      break;
    }
  }
  if (active === undefined) return `Checking past years, through ${latest}.`;
  // The latest month can land first, before the years the change line
  // compares. Naming only that year would hide the earlier years still
  // on the way.
  const earlierOpen = yearOrder.some((year) => {
    if (year >= latest) return false;
    const row = rows.get(year);
    return Boolean(row && row.done < row.total);
  });
  if (active === latest && earlierOpen) {
    return `Checking past years, ${latest}. Earlier years are still loading.`;
  }
  if (active === latest) return `Checking past years, ${latest}.`;
  return `Checking past years, through ${reached}. Still checking ${active}.`;
}

export const HISTORY_LOAD_FAILED =
  "Could not load the history. Check the connection and try again.";

export type DrawPhase = "ready" | "corner" | "too-small";

export function drawBannerText(
  phase: DrawPhase,
  coarse: boolean,
  keyboard = false
): string {
  if (phase === "corner") {
    return "First corner is set. Turn the globe, then press Enter to finish the box.";
  }
  if (phase === "too-small") {
    if (keyboard) {
      return "That box is too small. Turn the globe a little more, then press Enter.";
    }
    return "That box is too small. Drag a bigger box.";
  }
  if (coarse) {
    return "Drag your finger on the globe to draw a box, or pick a sample.";
  }
  return "Drag on the globe to draw a box, or pick a sample. Or press Enter at two corners.";
}

export function pointChartSubtitle(place: string, area: boolean): string {
  return area ? `Surrounding area near ${place}` : place;
}

export function regionChartSubtitle(from: string, to: string): string {
  return `The area you drew, from ${from} to ${to}`;
}

const MONTHS = [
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

interface IndexWords {
  low: string;
  mid: string;
  high: string;
  more: string;
  less: string;
}

const INDEX_WORDS: Partial<Record<LayerId, IndexWords>> = {
  ndvi: {
    low: "Barren",
    mid: "Some plants",
    high: "Lush green",
    more: "greener than usual",
    less: "less green than usual",
  },
  evi: {
    low: "Sparse",
    mid: "Some plants",
    high: "Dense",
    more: "greener than usual",
    less: "less green than usual",
  },
  aerosol: {
    low: "Clear",
    mid: "Hazy",
    high: "Thick",
    more: "thicker than usual",
    less: "clearer than usual",
  },
  soil: {
    low: "Dry",
    mid: "Damp",
    high: "Soaked",
    more: "wetter than usual",
    less: "drier than usual",
  },
};

export type ChartView = "values" | "anomaly";

export interface ChartTickInput {
  /** Physical values at the bottom, middle, and top of the axis. */
  values: readonly [number, number, number];
  scale: ProbeScale;
  layerId: LayerId | undefined;
  view: ChartView;
}

function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

function percentText(fraction: number, spanFraction: number): string {
  const pct = clamp01(fraction) * 100;
  const digits = spanFraction * 100 < 5 ? 1 : 0;
  const rounded = digits === 0 ? Math.round(pct) : Math.round(pct * 10) / 10;
  const text = Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(digits);
  return `${text}%`;
}

function onePlace(value: number, span: number): string {
  const digits = span < 3 ? 1 : 0;
  const rounded =
    digits === 0 ? Math.round(value) : Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(digits);
}

function rainText(value: number): string {
  const negative = value < 0;
  const abs = Math.abs(value);
  const rounded = abs < 10 ? Math.round(abs * 10) / 10 : Math.round(abs);
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return `${negative ? "-" : ""}${text} mm/h`;
}

function indexTick(
  value: number,
  span: number,
  scale: ProbeScale,
  words: IndexWords,
  view: ChartView
): string {
  const scaleSpan = scale.max - scale.min;
  const along =
    view === "anomaly"
      ? value / scaleSpan
      : clamp01((value - scale.min) / scaleSpan);
  if (view === "anomaly") {
    const pct = Math.round(Math.abs(along) * 1000) / 10;
    const text = Number.isInteger(pct)
      ? String(Math.round(pct))
      : pct.toFixed(1);
    return value > 0 ? `+${text}%` : `-${text}%`;
  }
  if (span / scaleSpan >= 0.45) {
    if (along < 0.34) return words.low;
    if (along > 0.66) return words.high;
    return words.mid;
  }
  return percentText(along, span / scaleSpan);
}

function tickOne(value: number, span: number, input: ChartTickInput): string {
  if (
    input.view === "anomaly" &&
    Math.abs(value) <= Math.max(span * 0.04, 1e-9)
  ) {
    return "usual";
  }
  const words = input.layerId ? INDEX_WORDS[input.layerId] : undefined;
  const scaleSpan = input.scale.max - input.scale.min;
  if (words && scaleSpan > 0) {
    return indexTick(value, span, input.scale, words, input.view);
  }
  if (input.scale.unit === "K") {
    const celsius = input.view === "anomaly" ? value : value - 273.15;
    const text = onePlace(Math.abs(celsius), span);
    if (input.view === "anomaly") {
      return celsius > 0 ? `+${text} °C` : `-${text} °C`;
    }
    return `${celsius < 0 ? "-" : ""}${text} °C`;
  }
  if (input.scale.unit === "°C") {
    const text = onePlace(Math.abs(value), span);
    if (input.view === "anomaly") {
      return value > 0 ? `+${text} °C` : `-${text} °C`;
    }
    return `${value < 0 ? "-" : ""}${text} °C`;
  }
  if (input.scale.unit === "%") {
    const text = onePlace(Math.abs(value), span);
    if (input.view === "anomaly") {
      return value > 0 ? `+${text}%` : `-${text}%`;
    }
    return `${Math.round(value)}%`;
  }
  if (input.scale.unit === "mm/hr") {
    if (input.view === "anomaly") {
      const body = rainText(Math.abs(value));
      return value > 0 ? `+${body}` : `-${body}`;
    }
    return rainText(value);
  }
  const digits = span < 1 ? 2 : span < 10 ? 1 : 0;
  return value.toFixed(digits);
}

/** Three axis labels, bottom then middle then top. */
export function chartAxisTicks(
  input: ChartTickInput
): [string, string, string] {
  const span = Math.abs(input.values[2] - input.values[0]);
  return [
    tickOne(input.values[0], span, input),
    tickOne(input.values[1], span, input),
    tickOne(input.values[2], span, input),
  ];
}

/** The closed disclosure that holds the scientific notes. */
export const MEASUREMENT_DETAILS_LABEL = "How this is measured";

function monthStamp(ym: YearMonth): string {
  return `${MONTHS[ym.month - 1] ?? "Month"} ${ym.year}`;
}

function yearSpan(months: readonly YearMonth[]): string {
  let start = months[0].year;
  let end = months[0].year;
  for (const month of months) {
    if (month.year < start) start = month.year;
    if (month.year > end) end = month.year;
  }
  return start === end ? String(start) : `${start} to ${end}`;
}

function countPhrase(count: number, total: number): string {
  const noun = total === 1 ? "month" : "months";
  if (count === total) return `${total} ${noun}`;
  return `${count} of ${total} ${noun}`;
}

/** One short sentence when NASA never released a month in this span. */
function nasaGapNote(missing: readonly YearMonth[]): string {
  if (missing.length === 0) return "";
  if (missing.length === 1) {
    return `NASA did not release ${monthStamp(missing[0])}.`;
  }
  if (missing.length <= 3) {
    const names = missing.map(monthStamp);
    const last = names[names.length - 1] ?? "";
    const head = names.slice(0, -1).join(", ");
    const joiner = names.length === 2 ? " or " : ", or ";
    return `NASA did not release ${head}${joiner}${last}.`;
  }
  return `NASA did not release ${missing.length} months in this span.`;
}

/**
 * The one line under a finished chart.
 *
 * Low, average, and high use the same words as the axis. A month NASA never
 * released gets one plain sentence. The scientific notes stay out of this line.
 */
export function historySummaryLine(input: {
  months: readonly YearMonth[];
  /** Plotted gradient, one per month. Null is a month with no reading. */
  gradients: readonly (number | null)[];
  scale: ProbeScale;
  layerId: LayerId | undefined;
  view: ChartView;
  /** Months inside the span that NASA never released. */
  missingFromNasa?: readonly YearMonth[];
}): string {
  const months = input.months;
  if (months.length === 0) return "";
  const gradients = months.map((_, index) => input.gradients[index] ?? null);
  const displayed =
    input.view === "anomaly"
      ? anomalySeries(months.slice(), gradients)
      : gradients;
  const stats = seriesStats(displayed);
  const head = `${countPhrase(stats?.count ?? 0, months.length)} (${yearSpan(months)})`;
  const note = nasaGapNote(input.missingFromNasa ?? []);
  if (!stats) return note ? `${head}. ${note}` : head;

  const toPhysical = (value: number): number =>
    input.view === "anomaly"
      ? value * (input.scale.max - input.scale.min)
      : scaleValue(value, input.scale);
  const [low, average, high] = chartAxisTicks({
    values: [
      toPhysical(stats.min),
      toPhysical(stats.mean),
      toPhysical(stats.max),
    ],
    scale: input.scale,
    layerId: input.layerId,
    view: input.view,
  });
  const levels =
    low === "usual" && high === "usual"
      ? "About the same as usual"
      : `Low ${low}, average ${average === "usual" ? "about the same as usual" : average}, high ${high}`;
  const line = `${head} · ${levels}`;
  return note ? `${line}. ${note}` : line;
}

function bandWord(words: IndexWords, fraction: number): string {
  if (fraction < 0.34) return words.low;
  if (fraction > 0.66) return words.high;
  return words.mid;
}

function hoverPhrase(
  physical: number,
  scale: ProbeScale,
  layerId: LayerId | undefined,
  view: ChartView
): string {
  const words = layerId ? INDEX_WORDS[layerId] : undefined;
  const scaleSpan = scale.max - scale.min;
  if (view === "anomaly") {
    if (scaleSpan > 0 && Math.abs(physical) / scaleSpan < 0.01) {
      return "About the same as usual";
    }
    if (words && scaleSpan > 0) {
      const pct = Math.round((Math.abs(physical) / scaleSpan) * 100);
      const amount = pct < 1 ? "A little" : `${pct}%`;
      return physical > 0
        ? `${amount} ${words.more}`
        : `${amount} ${words.less}`;
    }
    if (scale.unit === "K" || scale.unit === "°C") {
      const text = onePlace(Math.abs(physical), Math.abs(physical));
      return physical > 0
        ? `${text} °C warmer than usual`
        : `${text} °C colder than usual`;
    }
    if (scale.unit === "mm/hr") {
      const body = rainText(Math.abs(physical));
      return physical > 0
        ? `${body} more than usual`
        : `${body} less than usual`;
    }
    if (scale.unit === "%") {
      const text = onePlace(Math.abs(physical), Math.abs(physical));
      return physical > 0
        ? `${text}% more than usual`
        : `${text}% less than usual`;
    }
    return physical > 0 ? "Higher than usual" : "Lower than usual";
  }
  if (words && scaleSpan > 0) {
    const fraction = clamp01((physical - scale.min) / scaleSpan);
    return `${bandWord(words, fraction)}, ${percentText(fraction, 1)}`;
  }
  if (scale.unit === "K") {
    return `${onePlace(physical - 273.15, 20)} °C`;
  }
  if (scale.unit === "°C") return `${onePlace(physical, 20)} °C`;
  if (scale.unit === "%") return `${Math.round(physical)}%`;
  if (scale.unit === "mm/hr") return rainText(physical);
  return physical.toFixed(2);
}

export function chartHoverText(input: {
  month: YearMonth;
  /** Plotted value in gradient space. Null when that month has no reading. */
  gradient: number | null;
  scale: ProbeScale;
  layerId: LayerId | undefined;
  view: ChartView;
}): string {
  const when = `${MONTHS[input.month.month - 1] ?? "Month"} ${input.month.year}`;
  if (input.gradient === null || !Number.isFinite(input.gradient)) {
    return `${when}: no reading`;
  }
  const physical =
    input.view === "anomaly"
      ? input.gradient * (input.scale.max - input.scale.min)
      : scaleValue(input.gradient, input.scale);
  return `${when}: ${hoverPhrase(physical, input.scale, input.layerId, input.view)}`;
}
