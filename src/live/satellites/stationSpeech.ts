import { ISS_NORAD_ID } from "../../lib/search/satellites";

export function isStationNorad(id: number | undefined): boolean {
  return id === ISS_NORAD_ID;
}

/** Laptop heading. The phone card uses the short name so the row still fits. */
export function stationCardTitle(compact: boolean): string {
  // The phone row is one line with Follow and Close, so the short name fits.
  return compact ? "ISS" : "International Space Station";
}

/** Nearest 10 km, so a small wobble does not rewrite the card. */
export function altitudeUpKm(altKm: number): number {
  if (!Number.isFinite(altKm)) return Number.NaN;
  return Math.round(altKm / 10) * 10;
}

/** Nearest 100 km/h. 7.66 km/s is about 27,600 km/h. */
export function speedKmh(speedKmS: number): number {
  if (!Number.isFinite(speedKmS)) return Number.NaN;
  return Math.round((speedKmS * 3600) / 100) * 100;
}

function grouped(value: number): string {
  return Math.round(value).toLocaleString("en-US");
}

export function readStationNumbers(
  fields: readonly { label: string; value: string }[]
): { altKm: number; speedKmS: number } | null {
  const value = (label: string): string =>
    fields.find((field) => field.label === label)?.value ?? "";
  if (!isStationNorad(Number(value("NORAD")))) return null;
  const altKm = Number(value("Altitude").replace(/[^\d.]/g, ""));
  const speedKmS = Number(value("Speed").replace(/[^\d.]/g, ""));
  if (!Number.isFinite(altKm) || !Number.isFinite(speedKmS)) return null;
  return { altKm, speedKmS };
}

/** "the Pacific Ocean", leaving a name that already has its article. */
export function spokenPlace(place: string): string {
  if (place.startsWith("the ")) return place;
  if (
    /(?:Ocean|Sea|Gulf|Channel|Bay|Strait)$/.test(place) ||
    /^(?:Sea|Gulf|Bay|Strait) /.test(place)
  ) {
    return `the ${place}`;
  }
  return place;
}

/**
 * Laptop sentence, after the name.
 * "420 km up, moving at 27,600 km/h, over the Indian Ocean"
 */
export function stationSpeech(input: {
  altKm: number;
  speedKmS: number;
  place?: string | null;
}): string {
  const height = `${grouped(altitudeUpKm(input.altKm))} km up`;
  const motion = `moving at ${grouped(speedKmh(input.speedKmS))} km/h`;
  const where =
    input.place && input.place.length > 0
      ? `, over ${spokenPlace(input.place)}`
      : "";
  return `${height}, ${motion}${where}`;
}

/** Phone line. The place stays on the answer card above this one. */
export function stationSpeechShort(input: {
  altKm: number;
  speedKmS: number;
}): string {
  return `${grouped(altitudeUpKm(input.altKm))} km up · ${grouped(speedKmh(input.speedKmS))} km/h`;
}
