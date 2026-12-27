/**
 * One experience card at a time. Opening Wonders, a tour, or another
 * left-side try closes whichever card was already up.
 */

export const EXPERIENCE_IDS = [
  "wonders",
  "lights",
  "guess",
  "daynight",
  "countries",
  "station",
  "tours",
  "happening",
  "extremes",
  "wheretogo",
  "clocks",
  "compare",
  "measure",
  "places",
  "whatshere",
] as const;

export type ExperienceId = (typeof EXPERIENCE_IDS)[number];

const closers = new Map<ExperienceId, () => void>();
let claiming = false;
let current: ExperienceId | null = null;

/** Remember how to close one experience. Safe to call more than once. */
export function registerExperience(id: ExperienceId, close: () => void): void {
  closers.set(id, close);
}

/**
 * Open this experience and close every other registered card first.
 * Closing a card must not call this, or the switch would loop.
 */
export function claimExperience(id: ExperienceId): void {
  if (claiming) return;
  claiming = true;
  try {
    for (const [other, close] of closers) {
      if (other === id) continue;
      close();
    }
    current = id;
  } finally {
    claiming = false;
  }
}

/** Close every open experience so a featured map can fill the globe. */
export function closeExperiences(): void {
  if (claiming) return;
  claiming = true;
  try {
    for (const close of closers.values()) close();
    current = null;
  } finally {
    claiming = false;
  }
}

/** The experience that last claimed the screen, if any. */
export function currentExperience(): ExperienceId | null {
  return current;
}

/** Drop every closer. Unit tests use this between cases. */
export function resetExperiences(): void {
  closers.clear();
  claiming = false;
  current = null;
}
