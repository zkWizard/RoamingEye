/**
 * One everyday sentence for the 20 year place history card.
 *
 * The card already prints the four readings. This line says what those
 * readings add up to, in words a first visit can use. Tiny moves stay
 * "steady". A missing reading is left out, never guessed.
 */

export const HISTORY_TAKEAWAY_IDS = [
  "ndvi",
  "precip",
  "soil",
  "airtemp",
] as const;

export type HistoryTakeawayId = (typeof HISTORY_TAKEAWAY_IDS)[number];

export type HistoryTakeawayStatus = "pending" | "ready" | "missing";

export interface HistoryTakeawayReading {
  id: HistoryTakeawayId;
  status: HistoryTakeawayStatus;
  /** Signed change. Percent for greenery, rain, and soil. Degrees C for air. */
  delta?: number;
  percent?: number | null;
  direction?: "up" | "down" | "flat";
}

/** Below these sizes a change is treated as steady, not a trend. */
export const HISTORY_STEADY = {
  greeneryPercent: 5,
  rainPercent: 8,
  soilPercent: 5,
  airCelsius: 0.3,
} as const;

const SLIGHT = {
  greeneryPercent: 10,
  rainPercent: 18,
  soilPercent: 12,
  airCelsius: 0.5,
} as const;

const CLEAR = {
  greeneryPercent: 20,
  rainPercent: 35,
  soilPercent: 25,
  airCelsius: 1.2,
} as const;

type Band = "steady" | "slight" | "clear" | "strong";

interface Phrase {
  text: string;
  band: Band;
  mild: boolean;
}

export function historyCheckingLine(spanYears: number): string {
  const years = wholeYears(spanYears);
  if (years === null) return "Checking the satellite record...";
  return `Checking ${years} years of satellite data...`;
}

export function historyTakeaway(
  readings: readonly HistoryTakeawayReading[],
  spanYears: number
): string {
  const years = wholeYears(spanYears);
  const span = years === null ? "these years" : `${years} years`;
  const byId = new Map(readings.map((reading) => [reading.id, reading]));
  const ready = HISTORY_TAKEAWAY_IDS.map((id) => byId.get(id)).filter(
    (reading): reading is HistoryTakeawayReading => reading?.status === "ready"
  );

  if (ready.length === 0) {
    return years === null
      ? "No reading for this spot yet."
      : `No ${years} year reading for this spot.`;
  }

  const phrases = ready
    .map((reading) => phraseFor(reading))
    .filter((phrase): phrase is Phrase => phrase !== null);

  if (phrases.length === 0) {
    return `Mostly steady over ${span}.`;
  }

  if (phrases.length === 1 && phrases[0].mild) {
    return `Mostly steady over ${span}, with ${mildClause(ready, phrases[0])}.`;
  }

  return `Over ${span}: ${joinPhrases(phrases.map((phrase) => phrase.text))}.`;
}

function phraseFor(reading: HistoryTakeawayReading): Phrase | null {
  if (reading.status !== "ready") return null;
  if (reading.direction === "flat") return null;

  if (reading.id === "airtemp") {
    const delta = finite(reading.delta);
    if (delta === null) return null;
    const size = Math.abs(delta);
    if (size < HISTORY_STEADY.airCelsius) return null;
    const warmer = delta > 0;
    if (size <= SLIGHT.airCelsius) {
      return {
        text: warmer ? "slightly warmer" : "slightly cooler",
        band: "slight",
        mild: true,
      };
    }
    const amount = `${size.toFixed(1)}\u00b0C`;
    if (size < CLEAR.airCelsius) {
      return {
        text: warmer ? `${amount} warmer` : `${amount} cooler`,
        band: "clear",
        mild: false,
      };
    }
    return {
      text: warmer
        ? `noticeably warmer, ${amount}`
        : `noticeably cooler, ${amount}`,
      band: "strong",
      mild: false,
    };
  }

  const percent = changePercent(reading);
  if (percent === null) return null;
  const size = Math.abs(percent);
  const steady =
    reading.id === "ndvi"
      ? HISTORY_STEADY.greeneryPercent
      : reading.id === "precip"
        ? HISTORY_STEADY.rainPercent
        : HISTORY_STEADY.soilPercent;
  if (size < steady) return null;

  const up = percent > 0;
  const slight =
    reading.id === "ndvi"
      ? SLIGHT.greeneryPercent
      : reading.id === "precip"
        ? SLIGHT.rainPercent
        : SLIGHT.soilPercent;
  const clear =
    reading.id === "ndvi"
      ? CLEAR.greeneryPercent
      : reading.id === "precip"
        ? CLEAR.rainPercent
        : CLEAR.soilPercent;

  const words = wordsFor(reading.id, up);
  if (size < slight) {
    return { text: `a bit ${words.slight}`, band: "slight", mild: true };
  }
  if (size < clear) {
    return { text: words.clear, band: "clear", mild: false };
  }
  return { text: `noticeably ${words.clear}`, band: "strong", mild: false };
}

function wordsFor(
  id: HistoryTakeawayId,
  up: boolean
): { slight: string; clear: string } {
  if (id === "ndvi") {
    return up
      ? { slight: "greener", clear: "greener" }
      : { slight: "less green", clear: "less green" };
  }
  if (id === "precip") {
    return up
      ? { slight: "wetter", clear: "wetter" }
      : { slight: "drier", clear: "drier" };
  }
  return up
    ? { slight: "moister soil", clear: "moister soil" }
    : { slight: "drier soil", clear: "drier soil" };
}

function mildClause(
  ready: readonly HistoryTakeawayReading[],
  phrase: Phrase
): string {
  const air = ready.find((reading) => reading.id === "airtemp");
  if (air && phrase.text.startsWith("slightly")) {
    const delta = finite(air.delta);
    if (delta !== null) {
      const sign = delta > 0 ? "+" : "\u2212";
      const warmer = delta > 0 ? "warmer" : "cooler";
      return `slightly ${warmer} air (${sign}${Math.abs(delta).toFixed(1)}\u00b0C)`;
    }
  }
  if (phrase.text === "a bit greener") return "a bit greener land";
  if (phrase.text === "a bit less green") return "a bit less green land";
  if (phrase.text === "a bit wetter") return "a bit more rain";
  if (phrase.text === "a bit drier") return "a bit less rain";
  return phrase.text;
}

function changePercent(reading: HistoryTakeawayReading): number | null {
  const percent = finite(reading.percent ?? null);
  if (percent !== null) return percent;
  return null;
}

function finite(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function wholeYears(spanYears: number): number | null {
  if (!Number.isFinite(spanYears) || spanYears < 1) return null;
  return Math.round(spanYears);
}

function joinPhrases(parts: readonly string[]): string {
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")}, and ${parts[parts.length - 1]}`;
}
