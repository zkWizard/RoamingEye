/**
 * Month and mood matching for the destination catalog.
 * Ranking prefers a closer fit, then a drier month, then the city name.
 */

import {
  climateForMonth,
  DESTINATIONS,
  type Destination,
  type MonthClimate,
} from "./catalog";
import { clampMonth, type MoodId } from "./moods";

export interface RankedPlace {
  destination: Destination;
  climate: MonthClimate;
  score: number;
}

export function matchesMood(climate: MonthClimate, mood: MoodId): boolean {
  const { highC, lowC, rain } = climate;
  if (mood === "warm") {
    return highC >= 24 && rain !== "wet" && rain !== "snow" && lowC >= 12;
  }
  if (mood === "mild") {
    return highC >= 16 && highC <= 25 && lowC >= 7 && rain !== "wet";
  }
  if (mood === "snow") {
    return rain === "snow" || (lowC <= 0 && highC <= 8);
  }
  if (mood === "dry") {
    return rain === "dry";
  }
  return highC >= 8 && highC <= 18 && rain !== "wet" && rain !== "snow";
}

function rainScore(rain: MonthClimate["rain"]): number {
  if (rain === "dry") return 8;
  if (rain === "light") return 5;
  if (rain === "showers") return 2;
  if (rain === "snow") return 3;
  return 0;
}

export function scorePlace(climate: MonthClimate, mood: MoodId): number {
  const { highC, lowC } = climate;
  const dry = rainScore(climate.rain);
  if (mood === "warm") {
    return highC * 2 + dry + Math.min(lowC, 22);
  }
  if (mood === "mild") {
    return 40 - Math.abs(highC - 21) * 3 - Math.abs(lowC - 12) + dry;
  }
  if (mood === "snow") {
    const snowBonus = climate.rain === "snow" ? 20 : 0;
    return snowBonus + (8 - highC) * 2 + dry;
  }
  if (mood === "dry") {
    const pleasant = 30 - Math.abs(highC - 24);
    return pleasant + dry * 2;
  }
  return 40 - Math.abs(highC - 14) * 3 + dry;
}

export function rankPlaces(
  monthNumber: number,
  mood: MoodId,
  catalog: readonly Destination[] = DESTINATIONS
): RankedPlace[] {
  const month = clampMonth(monthNumber);
  const ranked: RankedPlace[] = [];
  for (const destination of catalog) {
    const climate = climateForMonth(destination, month);
    if (!matchesMood(climate, mood)) continue;
    ranked.push({
      destination,
      climate,
      score: scorePlace(climate, mood),
    });
  }
  ranked.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.destination.city.localeCompare(b.destination.city);
  });
  return ranked;
}
