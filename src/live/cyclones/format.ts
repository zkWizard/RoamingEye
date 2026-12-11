import { classificationLabel, formatMovement } from "./parse";
import type { CycloneStorm } from "./types";

/** Saffir-Simpson category from 1-minute sustained wind in knots (NHC). */
export function saffirSimpsonLabel(knots: number | null): string {
  if (knots === null || !Number.isFinite(knots)) return "Category unknown";
  if (knots < 64) {
    if (knots < 34) return "Below hurricane strength";
    return "Tropical storm strength";
  }
  if (knots < 83) return "Category 1 hurricane";
  if (knots < 96) return "Category 2 hurricane";
  if (knots < 113) return "Category 3 hurricane";
  if (knots < 137) return "Category 4 hurricane";
  return "Category 5 hurricane";
}

/**
 * Marker fill for the storm icon. Same wind cuts as {@link saffirSimpsonLabel}.
 * Colours are the bright NHC map set, lifted a step so a pale category still
 * reads on satellite ocean and on a dark look.
 */
const MARKER_COLORS = {
  depression: "#3aa0ff",
  storm: "#00d6cf",
  cat1: "#ffe14a",
  cat2: "#ffc83d",
  cat3: "#ff9f1a",
  cat4: "#ff6a00",
  cat5: "#e10600",
  other: "#d5dae2",
} as const;

export function stormMarkerColor(storm: {
  classification: string;
  intensityKnots: number | null;
}): string {
  const knots = storm.intensityKnots;
  if (knots !== null && Number.isFinite(knots)) {
    if (knots < 34) return MARKER_COLORS.depression;
    if (knots < 64) return MARKER_COLORS.storm;
    if (knots < 83) return MARKER_COLORS.cat1;
    if (knots < 96) return MARKER_COLORS.cat2;
    if (knots < 113) return MARKER_COLORS.cat3;
    if (knots < 137) return MARKER_COLORS.cat4;
    return MARKER_COLORS.cat5;
  }
  const key = storm.classification.trim().toUpperCase();
  if (key === "TS" || key === "STS") return MARKER_COLORS.storm;
  if (key === "HU" || key === "TY") return MARKER_COLORS.cat3;
  if (key === "TD" || key === "STD" || key === "PC")
    return MARKER_COLORS.depression;
  return MARKER_COLORS.other;
}

/** Ink for the hurricane glyph on top of {@link stormMarkerColor}. */
export function stormGlyphInk(fill: string): string {
  const hex = fill.replace("#", "");
  const n = Number.parseInt(hex, 16);
  if (!Number.isFinite(n) || hex.length !== 6) return "#14181f";
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return luma > 0.42 ? "#14181f" : "#ffffff";
}

export function windSpeedMph(knots: number | null): string {
  if (knots === null || !Number.isFinite(knots)) return "Not reported";
  const mph = Math.round(knots * 1.15078);
  if (mph < 1) return "Under 1 mile an hour";
  return `About ${mph} miles an hour`;
}

/** What the gold line and the pale shape mean, in one card note. */
export function stormNote(): string {
  return "The gold line is the path so far. The pale area is where it may go next.";
}

export function stormCardFields(storm: CycloneStorm): {
  label: string;
  value: string;
}[] {
  return [
    { label: "Status", value: classificationLabel(storm.classification) },
    { label: "Category", value: saffirSimpsonLabel(storm.intensityKnots) },
    { label: "Wind", value: windSpeedMph(storm.intensityKnots) },
    {
      label: "Movement",
      value: formatMovement(storm.movementDirDeg, storm.movementSpeedMph),
    },
  ];
}

export function stormTitle(storm: CycloneStorm): string {
  const kind = classificationLabel(storm.classification);
  if (!kind || kind === storm.classification.trim()) return storm.name;
  return `${kind} ${storm.name}`;
}
