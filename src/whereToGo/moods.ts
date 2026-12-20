/**
 * Everyday weather moods for the Where should I go finder.
 * Labels stay plain so a first visit does not need a climate glossary.
 */

export type MoodId = "warm" | "mild" | "snow" | "dry" | "cool";

export type RainKind = "dry" | "light" | "showers" | "wet" | "snow";

export const MOODS: readonly { id: MoodId; label: string }[] = [
  { id: "warm", label: "Warm & sunny" },
  { id: "mild", label: "Mild & pleasant" },
  { id: "snow", label: "Snowy & cozy" },
  { id: "dry", label: "Dry & clear" },
  { id: "cool", label: "Cool escape" },
];

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function isMoodId(value: string): value is MoodId {
  return (
    value === "warm" ||
    value === "mild" ||
    value === "snow" ||
    value === "dry" ||
    value === "cool"
  );
}

export function moodLabel(id: MoodId): string {
  return MOODS.find((mood) => mood.id === id)?.label ?? "Warm & sunny";
}

export function rainNote(kind: RainKind): string {
  if (kind === "dry") return "Mostly dry";
  if (kind === "light") return "Light showers";
  if (kind === "showers") return "A few rainy days";
  if (kind === "wet") return "Often wet";
  return "Snow is common";
}

export function currentMonth(now = new Date()): number {
  return now.getMonth() + 1;
}

export function clampMonth(month: number): number {
  if (!Number.isFinite(month)) return currentMonth();
  const rounded = Math.round(month);
  if (rounded < 1) return 1;
  if (rounded > 12) return 12;
  return rounded;
}
