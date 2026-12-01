import type { City } from "./cities";
import type { InspectFields } from "./earthquakeCard";

export function populationPhrase(pop: number | null): string {
  if (pop === null || !Number.isFinite(pop) || pop < 0) return "Not recorded";
  const rounded = Math.round(pop);
  if (rounded >= 1_000_000) {
    const millions = rounded / 1_000_000;
    const text =
      millions >= 100
        ? String(Math.round(millions))
        : (Math.round(millions * 10) / 10).toFixed(1).replace(/\.0$/, "");
    return `${text} million`;
  }
  return rounded.toLocaleString("en-US");
}

/** Plain-language card for one city marker. The name is the title. */
export function cityCard(city: City, localTime: string): InspectFields {
  const country = city.country?.trim();
  return {
    title: city.name,
    fields: [
      { label: "Country", value: country ? country : "Not recorded" },
      { label: "Population", value: populationPhrase(city.pop) },
      { label: "Local time", value: localTime },
    ],
  };
}
