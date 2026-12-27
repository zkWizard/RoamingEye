/**
 * Everyday sentences for the Happening Now drawer.
 * Nothing here fetches, and nothing invents a missing event.
 */

import { withArticle } from "../explore/copy";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export type PulseCategory = "quake" | "storm" | "fire" | "volcano" | "station";

export type PulseFilter =
  "all" | "quakes" | "fires" | "storms" | "volcanoes" | "station";

export const PULSE_FILTERS: readonly { id: PulseFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "quakes", label: "Quakes" },
  { id: "fires", label: "Fires" },
  { id: "storms", label: "Storms" },
  { id: "volcanoes", label: "Volcanoes" },
  { id: "station", label: "Station" },
];

export function filterForCategory(category: PulseCategory): PulseFilter {
  if (category === "quake") return "quakes";
  if (category === "storm") return "storms";
  if (category === "fire") return "fires";
  if (category === "volcano") return "volcanoes";
  return "station";
}

export function categoryForFilter(filter: PulseFilter): PulseCategory | null {
  if (filter === "quakes") return "quake";
  if (filter === "storms") return "storm";
  if (filter === "fires") return "fire";
  if (filter === "volcanoes") return "volcano";
  if (filter === "station") return "station";
  return null;
}

function localDayKey(ms: number): string {
  const date = new Date(ms);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function previousLocalDayKey(ms: number): string {
  const date = new Date(ms);
  date.setDate(date.getDate() - 1);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

/**
 * "just now", "2 hours ago", "Today", "Yesterday", "3 days ago".
 * Future times read as just now.
 */
export function relativeAgo(now: number, then: number): string {
  if (!Number.isFinite(now) || !Number.isFinite(then)) return "just now";
  const delta = Math.max(0, now - then);
  if (delta < MINUTE_MS) return "just now";
  if (delta < HOUR_MS) {
    const minutes = Math.round(delta / MINUTE_MS);
    return minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`;
  }
  if (delta < 12 * HOUR_MS) {
    const hours = Math.round(delta / HOUR_MS);
    return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  }
  if (localDayKey(now) === localDayKey(then)) return "Today";
  if (previousLocalDayKey(now) === localDayKey(then)) return "Yesterday";
  const days = Math.max(1, Math.round(delta / DAY_MS));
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

export function quakeSizeWord(magnitude: number): string {
  if (!Number.isFinite(magnitude)) return "Earthquake";
  if (magnitude >= 8) return "Great";
  if (magnitude >= 7) return "Major";
  if (magnitude >= 6) return "Strong";
  if (magnitude >= 5) return "Moderate";
  if (magnitude >= 4) return "Light";
  return "Small";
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
  const size = quakeSizeWord(input.magnitude);
  const where = spokenQuakePlace(input.place, input.fallbackPlace);
  const sizeBit =
    size === "Earthquake" ? `Earthquake ${mag}` : `${size} ${mag} earthquake`;
  return `${sizeBit} near ${where}, ${relativeAgo(input.now, input.time)}`;
}

/** Size stays in the headline, so the badge only names the kind. */
export function quakePill(): string {
  return "Earthquake";
}

export function stormHeadline(input: {
  name: string;
  kind: string;
  place: string;
  onLand: boolean;
}): string {
  const where = withArticle(spokenLivePlace(input.place));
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

/** A missing lookup used to print "Earth". Everyday copy names a real place. */
export function spokenLivePlace(place: string, fallback = "this area"): string {
  const raw = place.trim();
  if (!raw || /^earth$/i.test(raw)) return fallback;
  return raw;
}

export function fireHeadline(input: {
  name: string | null;
  place: string;
}): string {
  const where = withArticle(spokenLivePlace(input.place));
  const named = input.name?.trim() ?? "";
  if (!named) return `Fires burning in ${where}`;
  const title = named.startsWith("The ") ? named : `The ${named}`;
  return `${title} is burning in ${where}`;
}

export function firePill(): string {
  return "Fire";
}

export function volcanoHeadline(input: {
  name: string;
  place: string;
  time: number | null;
  now: number;
}): string {
  const name = input.name.trim() || "A volcano";
  const place = input.place.trim();
  const where = place ? ` in ${withArticle(place)}` : "";
  const when =
    input.time !== null && Number.isFinite(input.time)
      ? `, ${relativeAgo(input.now, input.time)}`
      : "";
  return `${name} volcano${where} is active${when}`;
}

export function volcanoPill(): string {
  return "Volcano";
}

export function stationHeadline(place: string): string {
  return `Space Station passing over ${withArticle(spokenLivePlace(place, "Earth"))} right now`;
}

export function stationPill(): string {
  return "Station";
}

export function quietMessage(category: PulseCategory): string {
  if (category === "quake") {
    return "No strong earthquakes in the last week.";
  }
  if (category === "storm") return "No active storms right now.";
  if (category === "fire") return "No large fire clusters showing right now.";
  if (category === "volcano") {
    return "No volcanoes showing activity right now.";
  }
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
  if (category === "volcano") {
    return "The volcano list is unavailable right now.";
  }
  return "The space station location is unavailable right now.";
}

export function emptyDrawerMessage(filter: PulseFilter): string {
  if (filter === "quakes") return quietMessage("quake");
  if (filter === "storms") return quietMessage("storm");
  if (filter === "fires") return quietMessage("fire");
  if (filter === "volcanoes") return quietMessage("volcano");
  if (filter === "station") return quietMessage("station");
  return "Nothing live is showing right now.";
}

export function emptyDrawerHint(filter: PulseFilter): string {
  if (filter === "all") {
    return "When a quake, fire, storm, or volcano is active, it will show up here.";
  }
  return "Try All to see what else is live, or check back later.";
}

export function filterTabLabel(label: string, count: number | null): string {
  if (count === null) return label;
  if (count === 0 && label !== "All") {
    if (label === "Station") return "Station quiet";
    return `No ${label.toLowerCase()}`;
  }
  return `${label} ${count}`;
}

export function detailWhenLabel(
  now: number,
  at: number | null,
  fallback: string
): string {
  if (at === null || !Number.isFinite(at)) return fallback;
  return relativeAgo(now, at);
}

export function seeOverTimeLabel(category: PulseCategory): string | null {
  if (category === "fire") return "See smoke over time";
  if (category === "storm") return "See rain over time";
  if (category === "volcano") return "See ash over time";
  if (category === "quake") return "See the land over time";
  return null;
}
