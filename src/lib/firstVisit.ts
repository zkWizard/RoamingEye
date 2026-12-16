/**
 * Who should see the first-visit welcome. A returning session, a shared
 * link, or a visitor who already closed the welcome goes straight to the
 * view they asked for.
 */

/** A story in the Stories list. A first visit no longer plays it on its own. */
export const WELCOME_STORY_ID = "sahel-monsoon-2024";

/** Set once the visitor moves the timeline themselves. */
export const TIME_HINT_KEY = "roamingeye:time-hint";

export interface WelcomeSignals {
  /** lib/storiesWelcome.ts already recorded a close or a play. */
  welcomed: boolean;
  /** A stored session has a layer, so this browser has been here. */
  hasSessionLayer: boolean;
  /** `location.hash`, with or without the leading `#`. */
  hash: string;
  /** `location.search`, with or without the leading `?`. */
  search: string;
}

function carried(value: string, mark: string): boolean {
  return value.replace(new RegExp(`^${mark}`), "").trim().length > 0;
}

/**
 * True when the page should offer the welcome. A hash or a query string is
 * a shared or deep link, even when this browser has never been here.
 */
export function shouldOfferWelcome(signals: WelcomeSignals): boolean {
  if (signals.welcomed || signals.hasSessionLayer) return false;
  if (carried(signals.hash, "#")) return false;
  if (carried(signals.search, "\\?")) return false;
  return true;
}

/**
 * An upright phone shows the colour scale and the plain source name once
 * the welcome is out of the way. A short window stays folded, because the
 * open dock would leave the screen. The welcome itself keeps the short bar
 * so the card can sit above it.
 */
export function phoneDockShowsScale(input: {
  width: number;
  height: number;
  welcome: boolean;
}): boolean {
  return input.width <= 540 && input.height > 460 && !input.welcome;
}
