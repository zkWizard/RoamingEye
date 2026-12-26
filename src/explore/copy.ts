/**
 * Plain sentences for the Explore row. No feed names, no codes.
 */

const THE_COUNTRIES = new Set([
  "Philippines",
  "Netherlands",
  "Bahamas",
  "Gambia",
  "Congo",
]);

/** "the Philippines", leaving a phrase that already has its article. */
export function withArticle(place: string): string {
  const name = place.trim();
  if (!name) return "this place";
  if (name.startsWith("the ")) return name;
  if (THE_COUNTRIES.has(name)) return `the ${name}`;
  if (
    name.endsWith("Ocean") ||
    name.endsWith("Sea") ||
    name.endsWith("Gulf") ||
    name.endsWith("Bay") ||
    name.endsWith("Strait")
  ) {
    return `the ${name}`;
  }
  return name;
}

/** "KRISTINE" becomes "Kristine". A name that is already mixed stays. */
export function plainName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "";
  const letters = trimmed.replace(/[^A-Za-z]+/g, "");
  if (letters.length > 0 && letters === letters.toUpperCase()) {
    return trimmed
      .toLowerCase()
      .replace(/(^|[\s-])([a-z])/g, (_match, lead: string, letter: string) => {
        return `${lead}${letter.toUpperCase()}`;
      });
  }
  return trimmed;
}

export function stormTitle(place: string, onLand: boolean): string {
  const where = withArticle(place);
  if (!onLand && /Ocean$|Sea$|Gulf$|Bay$|Strait$/.test(where)) {
    return `A storm is spinning over ${where}`;
  }
  return `A storm is spinning near ${where}`;
}

const STORM_KINDS = new Set([
  "tropical depression",
  "subtropical depression",
  "tropical storm",
  "hurricane",
  "subtropical storm",
  "post-tropical cyclone",
  "typhoon",
  "potential tropical cyclone",
]);

export function stormLine(name: string, kind: string): string {
  const who = plainName(name);
  const word = kind.trim().toLowerCase();
  const known = STORM_KINDS.has(word);
  if (who && known) {
    return `${who} is a ${word}. The gold line is where it has been.`;
  }
  if (who)
    return `${who} is spinning there. The gold line is where it has been.`;
  return "The gold line is where it has been.";
}

export function fireTitle(place: string, fireName: string | null): string {
  const where = withArticle(place);
  const named = fireName ? plainName(fireName) : "";
  if (!named) return `Fires burning in ${where}`;
  const title = named.startsWith("The ") ? named : `The ${named}`;
  return `${title} is burning in ${where}`;
}

/** Short chip text so a phone Explore row can show every name. */
export function fireChipTitle(
  place: string,
  fireName: string | null,
  phone = false
): string {
  if (!phone) return fireTitle(place, fireName);
  const named = fireName ? plainName(fireName) : "";
  if (named) {
    const bare = named.startsWith("The ") ? named.slice(4) : named;
    return /fire/i.test(bare) ? bare : `${bare} fire`;
  }
  return `Fires in ${withArticle(place)}`;
}

export function fireLine(): string {
  return "Orange dots are hot spots satellites saw today.";
}

export function stationTitle(place: string): string {
  return `The space station is over ${withArticle(place)} right now`;
}

export function stationLine(): string {
  return "The bright dot is the station, passing overhead.";
}

export function sunriseTitle(place: string): string {
  return `Sunrise is sweeping across ${place}`;
}

/** Short chip text so the Explore row can show the whole line. */
export function sunriseChipTitle(): string {
  return "Sunrise now";
}

export function sunriseLine(): string {
  return "Day is on one side of this line and night is on the other.";
}

export const LOOK_HINT = "Drag the Earth to look around.";
