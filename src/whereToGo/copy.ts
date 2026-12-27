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

export const FINDER_LEAD = "Pick a month or a mood, then fly there.";

export const FINDER_NOTE =
  "Usual weather for that month, not today's forecast.";

export const BACK_TO_PLACES = "Back to places";

export function placeTitle(city: string, country: string): string {
  return city === country ? city : `${city}, ${country}`;
}

export function landedLine(city: string, country: string): string {
  return `You are in ${placeTitle(city, country)}`;
}

export function placesCountLine(count: number, monthName: string): string {
  if (count === 1) return `1 place for ${monthName}`;
  return `${count} places for ${monthName}`;
}
