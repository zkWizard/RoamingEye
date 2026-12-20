import type { WonderFilterId } from "./copy";
import { WONDER_PLACES, type WonderPlace } from "./catalog";

export function isWonderFilter(value: string): value is WonderFilterId {
  return (
    value === "all" ||
    value === "mountains" ||
    value === "coast" ||
    value === "ancient" ||
    value === "wildlife"
  );
}

/** Places that belong on the globe for the chosen pill. */
export function filterWonders(
  filter: WonderFilterId,
  places: readonly WonderPlace[] = WONDER_PLACES
): WonderPlace[] {
  if (filter === "all") return [...places];
  return places.filter((place) => place.category === filter);
}
