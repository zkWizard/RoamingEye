/**
 * Local clock in a capital city. Uses the IANA zone so daylight saving
 * is included, and stays independent of the visitor's own zone.
 */
export function formatCapitalTime(now: Date, timeZone: string): string {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    return "Not available";
  }
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).formatToParts(now);
    const hour = parts.find((part) => part.type === "hour")?.value;
    const minute = parts.find((part) => part.type === "minute")?.value;
    const dayPeriod = parts
      .find((part) => part.type === "dayPeriod")
      ?.value?.toLowerCase();
    if (!hour || !minute || !dayPeriod) return "Not available";
    return `${hour}:${minute} ${dayPeriod}`;
  } catch {
    return "Not available";
  }
}
