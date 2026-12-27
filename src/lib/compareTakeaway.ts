import { formatRain, formatTemp, formatTimes } from "./compareClimate";
import { formatProbeValue, PROBE_SCALES, quantizationStep } from "./probe";
import type { LayerId } from "./timeline";

/**
 * One everyday sentence for a two-place comparison. The card still prints
 * the numbers. This line says what they add up to, in words a first visit
 * can use. A tiny gap stays "about the same". A missing reading is named,
 * never guessed.
 */

export interface CompareTakeawayReading {
  placeA: string;
  placeB: string;
  layer: LayerId;
  monthLabel: string;
  valueA: number | null;
  valueB: number | null;
}

const PLAIN: Partial<
  Record<LayerId, { noun: string; more: string; less: string }>
> = {
  ndvi: { noun: "greenery", more: "greener", less: "less green" },
  evi: { noun: "greenery", more: "greener", less: "less green" },
  snow: { noun: "snow", more: "snowier", less: "less snowy" },
  swe: { noun: "snow water", more: "deeper in snow", less: "thinner in snow" },
  sst: { noun: "ocean temperature", more: "warmer", less: "cooler" },
  aerosol: { noun: "smoke and dust", more: "hazier", less: "clearer" },
  soil: { noun: "ground moisture", more: "wetter", less: "drier" },
  water: { noun: "surface water", more: "wetter", less: "drier" },
  nightlights: { noun: "night lights", more: "brighter", less: "darker" },
};

export function compareTakeaway(reading: CompareTakeawayReading): string {
  if (reading.layer === "precip") return rainTakeaway(reading);
  if (
    reading.layer === "lst" ||
    reading.layer === "airtemp" ||
    reading.layer === "sst"
  ) {
    return tempTakeaway(reading);
  }
  return plainTakeaway(reading);
}

export function weatherCompareTakeaway(
  nameA: string,
  tempA: number | null,
  nameB: string,
  tempB: number | null
): string {
  if (tempA === null && tempB === null) {
    return `${nameA} and ${nameB} are ready to compare.`;
  }
  if (tempA === null || tempB === null) {
    const known = tempA === null ? nameB : nameA;
    const missing = tempA === null ? nameA : nameB;
    const value = (tempA === null ? tempB : tempA) as number;
    const temp = formatTemp(value);
    return `${known} is ${temp.primary} (${temp.secondary}) right now. ${missing} has no temperature yet.`;
  }
  const delta = tempA - tempB;
  if (Math.abs(delta) < 0.6) {
    const temp = formatTemp((tempA + tempB) / 2);
    return `${nameA} and ${nameB} feel about the same right now, around ${temp.primary} (${temp.secondary}).`;
  }
  const warmer = delta > 0 ? nameA : nameB;
  const cooler = delta > 0 ? nameB : nameA;
  const warm = formatTemp(delta > 0 ? tempA : tempB);
  const cool = formatTemp(delta > 0 ? tempB : tempA);
  return `${warmer} is warmer than ${cooler} right now, ${warm.primary} (${warm.secondary}) compared with ${cool.primary} (${cool.secondary}).`;
}

function rainTakeaway(reading: CompareTakeawayReading): string {
  const { placeA, placeB, monthLabel, valueA, valueB } = reading;
  if (valueA === null && valueB === null) {
    return `Rain numbers for ${placeA} and ${placeB} are not in for ${monthLabel}.`;
  }
  if (valueA === null || valueB === null) {
    const known = valueA === null ? placeB : placeA;
    const missing = valueA === null ? placeA : placeB;
    const rain = formatRain((valueA === null ? valueB : valueA) as number);
    return `${known} got ${rain.primary} (${rain.secondary}) of rain in ${monthLabel}. ${missing} has no rain reading for that month.`;
  }
  if (valueA < 1 && valueB < 1) {
    return `${placeA} and ${placeB} got almost no rain in ${monthLabel}.`;
  }
  const low = Math.min(valueA, valueB);
  const high = Math.max(valueA, valueB);
  const rainA = formatRain(valueA);
  const rainB = formatRain(valueB);
  if (low < 1) {
    const winner = valueA >= valueB ? placeA : placeB;
    const loser = valueA >= valueB ? placeB : placeA;
    const rain = formatRain(high);
    return `${winner} got ${rain.primary} (${rain.secondary}) of rain in ${monthLabel}. ${loser} got almost none.`;
  }
  if (high / low < 1.25) {
    return `${placeA} and ${placeB} got about the same rain in ${monthLabel}, ${rainA.primary} (${rainA.secondary}) and ${rainB.primary} (${rainB.secondary}).`;
  }
  const winner = valueA >= valueB ? placeA : placeB;
  const loser = valueA >= valueB ? placeB : placeA;
  const winRain = valueA >= valueB ? rainA : rainB;
  const loseRain = valueA >= valueB ? rainB : rainA;
  return `${winner} got about ${formatTimes(high / low)} times more rain than ${loser} in ${monthLabel}, ${winRain.primary} (${winRain.secondary}) compared with ${loseRain.primary} (${loseRain.secondary}).`;
}

function tempTakeaway(reading: CompareTakeawayReading): string {
  const { placeA, placeB, monthLabel, valueA, valueB } = reading;
  if (valueA === null && valueB === null) {
    return `Temperature numbers for ${placeA} and ${placeB} are not in for ${monthLabel}.`;
  }
  if (valueA === null || valueB === null) {
    const known = valueA === null ? placeB : placeA;
    const missing = valueA === null ? placeA : placeB;
    const temp = formatTemp((valueA === null ? valueB : valueA) as number);
    return `${known} averaged ${temp.primary} (${temp.secondary}) in ${monthLabel}. ${missing} has no temperature reading for that month.`;
  }
  const deltaC = valueA - valueB;
  const tempA = formatTemp(valueA);
  const tempB = formatTemp(valueB);
  if (Math.abs(deltaC) < 0.6) {
    return `${placeA} and ${placeB} were about the same temperature in ${monthLabel}, around ${tempA.primary} (${tempA.secondary}).`;
  }
  const warmer = deltaC > 0 ? placeA : placeB;
  const cooler = deltaC > 0 ? placeB : placeA;
  const warm = deltaC > 0 ? tempA : tempB;
  const cool = deltaC > 0 ? tempB : tempA;
  const gapC = Math.max(1, Math.round(Math.abs(deltaC)));
  // Use the same rounded Fahrenheit figures the card prints, so the gap
  // matches 76°F beside 38°F rather than a separately rounded Celsius step.
  const warmF = Math.round(((deltaC > 0 ? valueA : valueB) * 9) / 5 + 32);
  const coolF = Math.round(((deltaC > 0 ? valueB : valueA) * 9) / 5 + 32);
  const gapF = Math.max(1, Math.abs(warmF - coolF));
  return `${warmer} was about ${gapC}\u00b0C (${gapF}\u00b0F) warmer than ${cooler} in ${monthLabel}, ${warm.primary} (${warm.secondary}) compared with ${cool.primary} (${cool.secondary}).`;
}

function plainTakeaway(reading: CompareTakeawayReading): string {
  const speech = PLAIN[reading.layer] ?? {
    noun: "reading",
    more: "higher",
    less: "lower",
  };
  const { placeA, placeB, monthLabel, valueA, valueB, layer } = reading;
  if (valueA === null && valueB === null) {
    return `${placeA} and ${placeB} have no ${speech.noun} reading for ${monthLabel}.`;
  }
  if (valueA === null || valueB === null) {
    const known = valueA === null ? placeB : placeA;
    const missing = valueA === null ? placeA : placeB;
    return `${known} has a ${speech.noun} reading for ${monthLabel}. ${missing} has none.`;
  }
  const scale = PROBE_SCALES[layer];
  if (Math.abs(valueA - valueB) <= quantizationStep(scale)) {
    return `${placeA} and ${placeB} look about the same for ${speech.noun} in ${monthLabel}.`;
  }
  const winner = valueA > valueB ? placeA : placeB;
  const loser = valueA > valueB ? placeB : placeA;
  if (layer === "ndvi" || layer === "evi") {
    return `${winner} looks ${speech.more} than ${loser} in ${monthLabel}.`;
  }
  return `${winner} is ${speech.more} than ${loser} in ${monthLabel} (${formatProbeValue(valueA, scale)} compared with ${formatProbeValue(valueB, scale)}).`;
}
