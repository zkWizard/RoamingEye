import type { InspectFields } from "./earthquakeCard";
import { canonicalVolcanoType } from "./volcanoMorphology";
import type { Volcano } from "./volcanoes";

/** Everyday names for the catalog's landform words. */
const PLAIN_SHAPE: Record<string, string> = {
  Stratovolcano: "Steep cone",
  Shield: "Broad gentle cone",
  "Shield(pyroclastic)": "Broad cone with ash",
  Caldera: "Wide crater",
  Complex: "Mixed shape",
  Compound: "Cluster of cones",
  "Volcanic field": "Field of vents",
  "Fissure vent": "Crack in the ground",
  "Pyroclastic cone": "Small ash cone",
  "Lava dome": "Rounded lava hill",
  Maar: "Crater lake",
  "Crater rows": "Row of craters",
  Cone: "Small cone",
  "Tuff cone": "Ash cone",
  "Lava cone": "Lava cone",
  "Tuff ring": "Low ash ring",
  "Explosion crater": "Blast crater",
};

export function lastEruptionValue(year: number | null): string {
  if (year === null || !Number.isFinite(year)) return "Year not recorded";
  if (year >= 1) return `In ${Math.trunc(year)}`;
  if (year === 0) return "Year 0";
  return `In ${Math.abs(Math.trunc(year))} BCE`;
}

/** Shape words a first visit can read. Unknown catalog words stay "Volcano". */
export function plainVolcanoShape(type: string | null | undefined): string {
  const canonical = canonicalVolcanoType(type);
  if (canonical.base === null) return "Shape not recorded";
  const base = PLAIN_SHAPE[canonical.base] ?? "Volcano";
  if (canonical.isMultiple && canonical.isUncertain) {
    return `Several ${base.toLowerCase()}s, shape not certain`;
  }
  if (canonical.isMultiple) return `Several ${base.toLowerCase()}s`;
  if (canonical.isUncertain) return `${base}, shape not certain`;
  return base;
}

function heightPhrase(meters: number | null): string | null {
  if (meters === null || !Number.isFinite(meters)) return null;
  const amount = Math.abs(Math.round(meters))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  if (meters > 0) return `${amount} m above the sea`;
  if (meters < 0) return `${amount} m under the sea`;
  return "At sea level";
}

/** Plain-language card for one volcano marker. The name is the title. */
export function volcanoCard(volcano: Volcano): InspectFields {
  const year = volcano.lastEruptionYear;
  const unknown = year === null || !Number.isFinite(year);
  const fields = [
    { label: "Shape", value: plainVolcanoShape(volcano.type) },
    { label: "Last eruption", value: lastEruptionValue(year) },
  ];
  const height = heightPhrase(volcano.elevation);
  if (height) fields.push({ label: "Height", value: height });
  const notes: string[] = [];
  if (volcano.country) notes.push(`In ${volcano.country}.`);
  if (unknown) {
    notes.push("The record shows it erupted, but gives no year.");
  }
  return {
    title: volcano.name,
    fields,
    note: notes.length > 0 ? notes.join(" ") : undefined,
  };
}
