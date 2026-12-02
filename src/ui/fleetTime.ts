const MONTHS = [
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

/** Date plus a short clock, in the visitor's zone, with a label such as CST. */
const INSTANT_FORMAT: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
};

/**
 * Print a feed time for the status panel.
 *
 * A clock time uses the visitor's own zone. Pass `timeZone` only to pin a
 * zone in a test. A daily product is one UTC day, so that date stays on the
 * UTC day and keeps the UTC label. A local clock would show the day before
 * or the day after.
 */
export function formatWhen(
  ms: number,
  kind: "instant" | "day",
  timeZone?: string
): string {
  if (kind === "day") {
    const date = new Date(ms);
    const month = MONTHS[date.getUTCMonth()] ?? "Jan";
    return `${date.getUTCDate()} ${month} ${date.getUTCFullYear()} UTC`;
  }
  const options: Intl.DateTimeFormatOptions = timeZone
    ? { ...INSTANT_FORMAT, timeZone }
    : INSTANT_FORMAT;
  return new Intl.DateTimeFormat(undefined, options).format(new Date(ms));
}
