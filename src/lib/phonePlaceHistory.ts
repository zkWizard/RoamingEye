/**
 * Phone stack for a searched place and the 20 year history card.
 * Desktop keeps the measured left rail. On a phone the place card
 * becomes a slim header while history is open, so the action row is
 * never clipped and the satellite photo stays in view.
 */

export const PHONE_PLACE_HISTORY_MAX = 540;

export interface PhonePlaceHistoryInput {
  viewportWidth: number;
  historyOpen: boolean;
}

export interface PhonePlaceHistoryLayout {
  /** Slim header: name, photo, subtitle, and Close. */
  compactPlace: boolean;
  hidePlaceActions: boolean;
  hidePlaceDetails: boolean;
}

/** Phone sheets compact the place card only while the history card is open. */
export function phonePlaceHistoryLayout(
  input: PhonePlaceHistoryInput
): PhonePlaceHistoryLayout {
  const compact =
    input.viewportWidth <= PHONE_PLACE_HISTORY_MAX && input.historyOpen;
  return {
    compactPlace: compact,
    hidePlaceActions: compact,
    hidePlaceDetails: compact,
  };
}
