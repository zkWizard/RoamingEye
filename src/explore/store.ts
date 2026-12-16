/** The row stays gone after Hide. The hint stays gone after the first touch. */
export const EXPLORE_HIDE_KEY = "roamingeye:explore-hide";
export const LOOK_HINT_KEY = "roamingeye:look-hint";

export function exploreRowWanted(stored: string | null): boolean {
  return stored !== "done";
}

export function lookHintWanted(stored: string | null): boolean {
  return stored !== "done";
}
