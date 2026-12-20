/**
 * Keyboard moves for the search list. The box keeps focus on the field, so
 * these helpers only decide which row is highlighted.
 */

/** Next highlight after an arrow, Home, or End. Null when the key is not a move. */
export function nextOptionIndex(
  activeIndex: number,
  count: number,
  key: string
): number | null {
  if (count <= 0) return null;
  switch (key) {
    case "ArrowDown":
      return activeIndex < 0 ? 0 : (activeIndex + 1) % count;
    case "ArrowUp":
      return activeIndex < 0 ? count - 1 : (activeIndex - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}

/** Escape closes the list and clears the field. */
export function isSearchDismissKey(key: string): boolean {
  return key === "Escape";
}
