/**
 * The chips on the Explore row. Built from rows the rest of the app
 * already knows how to load. Nothing here fetches.
 */

import {
  fireLine,
  fireTitle,
  stationLine,
  stationTitle,
  stormLine,
  stormTitle,
  sunriseChipTitle,
  sunriseLine,
} from "./copy";
import { cameraDistanceForSpan } from "./frame";

export type HighlightId = "storm" | "fire" | "station" | "sunrise";

export interface Highlight {
  id: HighlightId;
  title: string;
  line: string;
  lat: number;
  lon: number;
  /**
   * Null leaves the shaded map alone. Sunrise needs that map, because
   * the daily photo is drawn flat and hides the day/night line.
   */
  overlayId: "cyclones" | "fires" | "sat-stations" | null;
  distance: number;
}

export interface NamedPlace {
  place: string;
  onLand: boolean;
  lat: number;
  lon: number;
}

export interface HighlightInput {
  storm?:
    (NamedPlace & { name: string; kind: string; distance?: number }) | null;
  fire?: (NamedPlace & { name: string | null; distance?: number }) | null;
  station?: (NamedPlace & { distance?: number }) | null;
  sunrise?: {
    place: string;
    lat: number;
    lon: number;
    distance?: number;
  } | null;
  /** Phone chips use a shorter sunrise line so the row does not clip. */
  phone?: boolean;
}

function viewDistance(given: number | undefined, spanDeg: number): number {
  if (given !== undefined && Number.isFinite(given) && given > 1) return given;
  return cameraDistanceForSpan(spanDeg);
}

function finite(lat: number, lon: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lon);
}

/** At most four chips: a storm, fires, the station, then sunrise. */
export function buildHighlights(input: HighlightInput): Highlight[] {
  const chips: Highlight[] = [];
  const storm = input.storm;
  if (storm && finite(storm.lat, storm.lon) && storm.place.trim()) {
    chips.push({
      id: "storm",
      title: stormTitle(storm.place, storm.onLand),
      line: stormLine(storm.name, storm.kind),
      lat: storm.lat,
      lon: storm.lon,
      overlayId: "cyclones",
      distance: viewDistance(storm.distance, 28),
    });
  }
  const fire = input.fire;
  if (fire && fire.onLand && finite(fire.lat, fire.lon) && fire.place.trim()) {
    chips.push({
      id: "fire",
      title: fireTitle(fire.place, fire.name),
      line: fireLine(),
      lat: fire.lat,
      lon: fire.lon,
      overlayId: "fires",
      distance: viewDistance(fire.distance, 20),
    });
  }
  const station = input.station;
  if (station && finite(station.lat, station.lon) && station.place.trim()) {
    chips.push({
      id: "station",
      title: stationTitle(station.place),
      line: stationLine(),
      lat: station.lat,
      lon: station.lon,
      overlayId: "sat-stations",
      distance: viewDistance(station.distance, 18),
    });
  }
  const sunrise = input.sunrise;
  if (sunrise && finite(sunrise.lat, sunrise.lon) && sunrise.place.trim()) {
    chips.push({
      id: "sunrise",
      title: sunriseChipTitle(sunrise.place, input.phone === true),
      line: sunriseLine(),
      lat: sunrise.lat,
      lon: sunrise.lon,
      overlayId: null,
      distance: viewDistance(sunrise.distance, 30),
    });
  }
  return chips;
}
