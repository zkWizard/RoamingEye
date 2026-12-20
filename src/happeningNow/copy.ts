/**
 * Everyday sentences for the Happening Now drawer.
 * Nothing here fetches, and nothing invents a missing event.
 */

import { withArticle } from "../explore/copy";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export type PulseCategory = "quake" | "storm" | "fire" | "station";

export type PulseFilter = "all" | "quakes" | "storms" | "fires" | "station";

export const PULSE_FILTERS: readonly { id: PulseFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "quakes", label: "Quakes" },
  { id: "storms", label: "Storms" },
  { id: "fires", label: "Fires" },
  { id: "station", label: "Space Station" },
];

export function filterForCategory(category: PulseCategory): PulseFilter {
  if (category === "quake") return "quakes";
  if (category === "storm") return "storms";
  if (category === "fire") return "fires";
  return "station";
}

export function categoryForFilter(filter: PulseFilter): PulseCategory | null {
  if (filter === "quakes") return "quake";
  if (filter === "storms") return "storm";
  if (filter === "fires") return "fire";
  if (filter === "station") return "station";
  return null;
}

/** "just now", "2 hours ago", "3 days ago". Future times read as just now. */
export function relativeAgo(now: number, then: number): string {
  if (!Number.isFinite(now) || !Number.isFinite(then)) return "just now";
  const delta = Math.max(0, now - then);
  if (delta < MINUTE_MS) return "just now";
  if (delta < HOUR_MS) {
    const minutes = Math.round(delta / MINUTE_MS);
    return minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`;
  }
  if (delta < DAY_MS) {
    const hours = Math.round(delta / HOUR_MS);
    return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  }
  const days = Math.round(delta / DAY_MS);
  return days === 1 ? "1 day ago" : `${days} days ago`;
}

/** "Updated just now", "Updated 4 min ago". */
export function updatedAgo(now: number, updatedAt: number): string {
  if (!Number.isFinite(updatedAt) || updatedAt <= 0) {
    return "Not updated yet";
  }
  const delta = Math.max(0, now - updatedAt);
  if (delta < MINUTE_MS) return "Updated just now";
  if (delta < HOUR_MS) {
    const minutes = Math.max(1, Math.round(delta / MINUTE_MS));
    return minutes === 1 ? "Updated 1 min ago" : `Updated ${minutes} min ago`;
  }
  if (delta < DAY_MS) {
    const hours = Math.max(1, Math.round(delta / HOUR_MS));
    return hours === 1 ? "Updated 1 hour ago" : `Updated ${hours} hours ago`;
  }
  const days = Math.max(1, Math.round(delta / DAY_MS));
  return days === 1 ? "Updated 1 day ago" : `Updated ${days} days ago`;
}

/**
 * USGS places look like "63 km SW of Kokopo, Papua New Guinea".
 * Everyday copy keeps the named place after "of".
 */
export function spokenQuakePlace(
  place: string | null,
  fallback: string
): string {
  const raw = place?.trim() ?? "";
  if (!raw) return fallback.trim() || "this area";
  const of = raw.toLowerCase().lastIndexOf(" of ");
  const named = of >= 0 ? raw.slice(of + 4).trim() : raw;
  return named || fallback.trim() || "this area";
}

export function quakeHeadline(input: {
  magnitude: number;
  place: string | null;
  fallbackPlace: string;
  time: number;
  now: number;
}): string {
  const mag = Number.isFinite(input.magnitude)
    ? input.magnitude.toFixed(1)
    : "?";
  const where = spokenQuakePlace(input.place, input.fallbackPlace);
  return `Magnitude ${mag} quake near ${where}, ${relativeAgo(input.now, input.time)}`;
}

export function quakePill(magnitude: number): string {
  if (!Number.isFinite(magnitude)) return "Earthquake";
  if (magnitude >= 6) return "Strong quake";
  if (magnitude >= 5) return "Moderate quake";
  return "Earthquake";
}

export function stormHeadline(input: {
  name: string;
  kind: string;
  place: string;
  onLand: boolean;
}): string {
  const where = withArticle(input.place.trim() || "this area");
  const near =
    !input.onLand && /Ocean$|Sea$|Gulf$|Bay$|Strait$/.test(where)
      ? `over ${where}`
      : `near ${where}`;
  const who = input.name.trim();
  const kind = input.kind.trim();
  if (who && kind) return `${kind} ${who} ${near}`;
  if (who) return `Active storm ${who} ${near}`;
  return `Active storm ${near}`;
}

export function stormPill(kind: string): string {
  const word = kind.trim();
  return word || "Storm";
}

export function fireHeadline(input: {
  name: string | null;
  place: string;
}): string {
  const where = withArticle(input.place.trim() || "this area");
  const named = input.name?.trim() ?? "";
  if (!named) return `Fires burning in ${where}`;
  const title = named.startsWith("The ") ? named : `The ${named}`;
  return `${title} is burning in ${where}`;
}

export function firePill(): string {
  return "Active fire";
}

export function stationHeadline(place: string): string {
  return `Space Station passing over ${withArticle(place.trim() || "Earth")} right now`;
}

export function stationPill(): string {
  return "Live";
}

export function quietMessage(category: PulseCategory): string {
  if (category === "quake") {
    return "No strong earthquakes in the last week.";
  }
  if (category === "storm") return "No active storms right now.";
  if (category === "fire") return "No large fire clusters showing right now.";
  return "The space station location is quiet right now.";
}

export function unavailableMessage(category: PulseCategory): string {
  if (category === "quake") {
    return "The earthquake list is unavailable right now.";
  }
  if (category === "storm") {
    return "The storm list is unavailable right now.";
  }
  if (category === "fire") {
    return "The fire map is unavailable right now.";
  }
  return "The space station location is unavailable right now.";
}

export function emptyDrawerMessage(filter: PulseFilter): string {
  if (filter === "quakes") return quietMessage("quake");
  if (filter === "storms") return quietMessage("storm");
  if (filter === "fires") return quietMessage("fire");
  if (filter === "station") return quietMessage("station");
  return "Nothing live is showing right now.";
}
