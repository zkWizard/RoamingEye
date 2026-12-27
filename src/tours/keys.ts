/**
 * Keyboard map for an open tour. Left and Right step, Escape closes.
 */

export type TourKeyAction = "prev" | "next" | "close";

export function tourKeyAction(key: string): TourKeyAction | null {
  if (key === "ArrowLeft") return "prev";
  if (key === "ArrowRight") return "next";
  if (key === "Escape") return "close";
  return null;
}

export function tourKeyTargetBlocked(target: EventTarget | null): boolean {
  if (!target || typeof target !== "object" || !("tagName" in target)) {
    return false;
  }
  const el = target as {
    tagName?: string;
    isContentEditable?: boolean;
  };
  const tag = el.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return Boolean(el.isContentEditable);
}
