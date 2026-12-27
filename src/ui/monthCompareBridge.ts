/** Lets Measure close a month comparison without sharing the place-compare closer. */

let exitMonthCompare: (() => void) | null = null;

export function setMonthCompareExit(exit: () => void): void {
  exitMonthCompare = exit;
}

export function dismissMonthCompare(): void {
  exitMonthCompare?.();
}
