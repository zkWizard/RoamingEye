/**
 * Words, filenames, and titles for a saved postcard.
 * Kept free of the DOM so the unit tests can pin every string.
 */

import { nearestCity } from "../lib/nearestCity";

export const POSTCARD_FRAMES = ["dark", "light", "bleed"] as const;
export type PostcardFrame = (typeof POSTCARD_FRAMES)[number];

export const POSTCARD_WATERMARK = "roamingeye.org";
export const POSTCARD_CAPTION_MAX = 80;
export const POSTCARD_TITLE_MAX = 60;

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
] as const;

export function isPostcardFrame(value: string): value is PostcardFrame {
  return (POSTCARD_FRAMES as readonly string[]).includes(value);
}

/** Trim, collapse spaces, and cap a user-facing line. */
export function clipPostcardLine(value: string, max: number): string {
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

/**
 * A filesystem-safe slug. Accents fold to ASCII, anything else becomes a
 * hyphen, and an empty result falls back to "earth".
 */
export function sanitizePostcardSlug(value: string): string {
  const folded = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const slug = folded
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
  return slug || "earth";
}

/** Keep a date stamp to digits and hyphens, or fall back to "view". */
export function sanitizePostcardStamp(value: string): string {
  const stamp = value
    .trim()
    .toLowerCase()
    .replace(/[^0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
  return stamp || "view";
}

/** roamingeye-tokyo-2026-12-20.png */
export function postcardFilename(place: string, stamp: string): string {
  return `roamingeye-${sanitizePostcardSlug(place)}-${sanitizePostcardStamp(stamp)}.png`;
}

/**
 * Turn an ISO day into "Dec 20, 2026". A month or year label is left as is.
 */
export function friendlyPostcardDate(value: string): string {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!iso) return value.trim();
  const year = Number(iso[1]);
  const month = Number(iso[2]);
  const day = Number(iso[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return value.trim();
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

/** "Today's Earth, Dec 20, 2026" */
export function postcardSubtitle(layerName: string, dateLabel: string): string {
  const layer = clipPostcardLine(layerName, 40) || "Earth";
  const date = friendlyPostcardDate(dateLabel);
  return date ? `${layer}, ${date}` : layer;
}

/**
 * Prefer the searched place, then a named region, then the ocean under
 * the camera. "Open ocean" is too vague, so the ocean name wins there.
 */
export function defaultPostcardTitle(input: {
  searchedPlace?: string | null;
  regionName?: string | null;
  oceanName?: string | null;
}): string {
  const searched = clipPostcardLine(
    input.searchedPlace ?? "",
    POSTCARD_TITLE_MAX
  );
  if (searched) return searched;
  const region = clipPostcardLine(input.regionName ?? "", POSTCARD_TITLE_MAX);
  if (region && region !== "Open ocean") return region;
  const ocean = clipPostcardLine(input.oceanName ?? "", POSTCARD_TITLE_MAX);
  if (ocean) return ocean;
  return "Earth";
}

/** How close the camera must be before a city name belongs on the postcard. */
export const POSTCARD_NEAR_CITY_KM = 60;

export interface PostcardCaptionCity {
  name: string;
  lat: number;
  lon: number;
}

function nearestCaptionCity(
  lat: number,
  lon: number,
  cities: readonly PostcardCaptionCity[]
): { name: string; distanceKm: number } | null {
  const nearest = nearestCity(
    lat,
    lon,
    cities.map((city) => ({
      name: city.name,
      lat: city.lat,
      lon: city.lon,
      country: null,
    }))
  );
  if (!nearest) return null;
  return { name: nearest.city.name, distanceKm: nearest.distanceKm };
}

function withThe(name: string): string {
  if (/^(the |Atlantic|Pacific|Indian|Arctic|Southern)/i.test(name)) {
    return name.startsWith("the ") ? name : `the ${name}`;
  }
  if (/(Ocean|Sea|Gulf|Bay|Strait)$/.test(name)) return `the ${name}`;
  return name;
}

/**
 * Caption for the view under the camera. A city greeting is used only
 * when that city is genuinely nearby. Open water names the ocean, and
 * a wide unlabeled view falls back to a plain Earth line.
 */
export function defaultPostcardCaption(input: {
  lat: number;
  lon: number;
  searchedPlace?: string | null;
  regionName?: string | null;
  oceanName?: string | null;
  cities?: readonly PostcardCaptionCity[];
}): string {
  const nearest = nearestCaptionCity(input.lat, input.lon, input.cities ?? []);
  if (nearest && nearest.distanceKm <= POSTCARD_NEAR_CITY_KM) {
    return clipPostcardLine(
      `Greetings from ${nearest.name}!`,
      POSTCARD_CAPTION_MAX
    );
  }
  const region = clipPostcardLine(input.regionName ?? "", POSTCARD_TITLE_MAX);
  const ocean = clipPostcardLine(input.oceanName ?? "", POSTCARD_TITLE_MAX);
  if ((!region || region === "Open ocean") && ocean) {
    return clipPostcardLine(
      `View from ${withThe(ocean)}`,
      POSTCARD_CAPTION_MAX
    );
  }
  if (region && region !== "Open ocean") {
    return clipPostcardLine(`Greetings from ${region}!`, POSTCARD_CAPTION_MAX);
  }
  return "View from space";
}

export function frameLabel(frame: PostcardFrame): string {
  if (frame === "dark") return "Dark frame";
  if (frame === "light") return "Light frame";
  return "Full bleed";
}
