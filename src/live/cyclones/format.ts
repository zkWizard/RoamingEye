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

export function windSpeedMph(knots: number | null): string {
  if (knots === null || !Number.isFinite(knots)) return "Unknown";
  const mph = Math.round(knots * 1.15078);
  return `${knots} kn (${mph} mph)`;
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
  return `${storm.name} (${kind})`;
}
