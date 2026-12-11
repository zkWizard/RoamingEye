import { assessDataDelay } from "../../lib/dataDelay";
import type { WindSample } from "./field";

const COMPASS_16 = [
  "N",
  "NNE",
  "NE",
  "ENE",
  "E",
  "ESE",
  "SE",
  "SSE",
  "S",
  "SSW",
  "SW",
  "WSW",
  "W",
  "WNW",
  "NW",
  "NNW",
] as const;

const COMPASS_WORDS = [
  "north",
  "north-northeast",
  "northeast",
  "east-northeast",
  "east",
  "east-southeast",
  "southeast",
  "south-southeast",
  "south",
  "south-southwest",
  "southwest",
  "west-southwest",
  "west",
  "west-northwest",
  "northwest",
  "north-northwest",
] as const;

export function compass16(directionDeg: number): string {
  const wrapped = ((directionDeg % 360) + 360) % 360;
  const index = Math.round(wrapped / 22.5) % 16;
  return COMPASS_16[index];
}

/** Where the wind comes from, in words a visitor can say out loud. */
export function compassWords(directionDeg: number): string {
  const wrapped = ((directionDeg % 360) + 360) % 360;
  const index = Math.round(wrapped / 22.5) % 16;
  return COMPASS_WORDS[index] ?? "north";
}

const MPH_PER_MS = 2.236936;

/** A short name for how hard the wind is blowing. */
export function windStrength(speedMs: number): string {
  const mph = speedMs * MPH_PER_MS;
  if (!Number.isFinite(mph) || mph < 1) return "Almost no wind";
  if (mph < 8) return "Light wind";
  if (mph < 18) return "Steady wind";
  if (mph < 31) return "Strong wind";
  if (mph < 47) return "Very strong wind";
  return "Storm wind";
}

export function formatWindReadout(
  sample: WindSample,
  showTemperature: boolean
): string {
  const mph = sample.speed * MPH_PER_MS;
  const strength = windStrength(sample.speed);
  const from = compassWords(sample.directionDeg);
  const speed =
    !Number.isFinite(mph) || mph < 1
      ? "under 1 mile an hour"
      : `${Math.round(mph)} miles an hour`;
  const wind =
    strength === "Almost no wind"
      ? "Almost no wind"
      : `${strength} from the ${from}, ${speed}`;
  if (!showTemperature || !Number.isFinite(sample.t)) return wind;
  const fahrenheit = Math.round((sample.t * 9) / 5 + 32);
  return `${wind}, about ${fahrenheit}\u00b0F`;
}

/** Age line for the wind card, in words. Days once the field is a day old. */
export function updatedAgoLabel(time: string, nowMs: number): string {
  return assessDataDelay({ feed: "wind", updatedAt: time }, nowMs).ageLabel;
}
