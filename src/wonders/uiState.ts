import type { Wonder } from "./deck";

/** Visible Wonder Card state. Kept free of the DOM so Node tests can drive it. */
export interface WonderUiState {
  open: boolean;
  wonder: Wonder | null;
}

export const WONDER_CARD_COPY = {
  another: "Another surprise",
  share: "Share this spot",
  overTime: "See it over time",
  close: "Close",
  copied: "Link copied!",
  shared: "Shared",
} as const;

export function closedWonderUi(): WonderUiState {
  return { open: false, wonder: null };
}

/** Open the card on a landed wonder. */
export function showWonderUi(wonder: Wonder): WonderUiState {
  return { open: true, wonder };
}

/** Hide the card and keep the last wonder so Share can still name it. */
export function hideWonderUi(state: WonderUiState): WonderUiState {
  return { open: false, wonder: state.wonder };
}

export function wonderAnnounce(wonder: Wonder): string {
  return `${wonder.name}, ${wonder.region}`;
}
