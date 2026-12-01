import type { Volcano } from "./volcanoes";
import { qualifiedVolcanoTypeLabel } from "./volcanoMorphology";
import type { InspectFields } from "./earthquakeCard";

export function lastEruptionValue(year: number | null): string {
  if (year === null || !Number.isFinite(year)) return "Year unknown";
  if (year >= 1) return String(Math.trunc(year));
  if (year === 0) return "Year 0";
  return `${Math.abs(Math.trunc(year))} BCE`;
}

/** Plain-language card for one volcano marker. The name is the title. */
export function volcanoCard(volcano: Volcano): InspectFields {
  const year = volcano.lastEruptionYear;
  const unknown = year === null || !Number.isFinite(year);
  return {
    title: volcano.name,
    fields: [
      {
        label: "Type",
        value: qualifiedVolcanoTypeLabel(volcano.type) ?? "Not recorded",
      },
      { label: "Last eruption", value: lastEruptionValue(year) },
    ],
    note: unknown
      ? "The record shows it erupted, but gives no year."
      : undefined,
  };
}
