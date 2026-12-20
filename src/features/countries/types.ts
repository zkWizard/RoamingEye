/** Everyday facts for one country in the quick-fact explorer. */
export interface CountryFact {
  id: string;
  name: string;
  /** Extra names a visitor might type, such as USA or UK. */
  aliases: readonly string[];
  iso2: string;
  continent: Continent;
  region: string;
  capital: string;
  capitalLat: number;
  capitalLon: number;
  /** IANA zone for the capital clock. */
  timeZone: string;
  population: number;
  languages: string;
  currency: string;
  knownFor: string;
}

export type Continent =
  "Africa" | "Asia" | "Europe" | "North America" | "South America" | "Oceania";
