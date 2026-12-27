/**
 * First-visit welcome hide. The full dismiss lives in the entry module.
 * Later cards call this so a region, close-up, place, or comparison is
 * not covered by "Earth right now. Try a place." Hiding the card leaves
 * a flight the visitor already started.
 */

let hideWelcome: (() => void) | null = null;

export function setHideWelcome(hide: () => void): void {
  hideWelcome = hide;
}

export function hideWelcomeIfOpen(): void {
  hideWelcome?.();
}
