/**
 * Plain temperature and weather lines for the finder.
 * Numbers are usual monthly averages, not a live forecast.
 */

import { rainNote, type MoodId, type RainKind } from "./moods";

export function celsiusToFahrenheit(celsius: number): number {
  return Math.round((celsius * 9) / 5 + 32);
}

export function formatTempPair(celsius: number): string {
  const c = Math.round(celsius);
  return `${celsiusToFahrenheit(c)}°F (${c}°C)`;
}

export function formatTempRange(highC: number, lowC: number): string {
  return `Highs ${formatTempPair(highC)}, lows ${formatTempPair(lowC)}`;
}

export function weatherBadge(mood: MoodId, rain: RainKind): string {
  if (mood === "warm") return "Warm and sunny";
  if (mood === "mild") return "Mild and pleasant";
  if (mood === "snow") return "Snowy and cozy";
  if (mood === "dry") return rain === "dry" ? "Dry and clear" : "Mostly dry";
  return "Cool escape";
}

export function weatherLine(rain: RainKind): string {
  return rainNote(rain);
}

export const FINDER_NOTE =
  "These are usual temperatures for the month, not today's forecast.";
