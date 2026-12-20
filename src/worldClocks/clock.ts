/**
 * Local clocks from IANA zones. Intl.DateTimeFormat does the conversion,
 * so daylight saving stays correct without a handmade offset table.
 */

export interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

function partMap(
  instant: Date,
  timeZone: string,
  options: Intl.DateTimeFormatOptions
): Record<string, string> {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    ...options,
  }).formatToParts(instant);
  const out: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") out[part.type] = part.value;
  }
  return out;
}

export function zonedParts(instant: Date, timeZone: string): ZonedParts {
  const parts = partMap(instant, timeZone, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "numeric",
    minute: "2-digit",
    hourCycle: "h23",
  });
  let hour = Number(parts.hour);
  if (hour === 24) hour = 0;
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour,
    minute: Number(parts.minute),
  };
}

/** "2:30 pm" in the city's own zone. */
export function formatClockFace(instant: Date, timeZone: string): string {
  const text = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(instant);
  return text.replace(/\s+/g, " ").replace("AM", "am").replace("PM", "pm");
}

export function dayPeriod(hour: number): string {
  if (hour >= 5 && hour < 12) return "Morning";
  if (hour >= 12 && hour < 17) return "Afternoon";
  if (hour >= 17 && hour < 21) return "Evening";
  return "Late night";
}

function ymdKey(parts: ZonedParts): number {
  return parts.year * 10_000 + parts.month * 100 + parts.day;
}

/** Today, Tomorrow, or Yesterday compared with the viewer's calendar day. */
export function dayOffsetLabel(
  instant: Date,
  cityZone: string,
  viewerZone: string
): string {
  const city = ymdKey(zonedParts(instant, cityZone));
  const viewer = ymdKey(zonedParts(instant, viewerZone));
  if (city === viewer) return "Today";
  if (city > viewer) return "Tomorrow";
  return "Yesterday";
}

export function viewerTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/**
 * A Date for the viewer's local calendar day at `hour`:00.
 * Used when the meeting slider is dragged.
 */
export function instantAtViewerHour(
  hour: number,
  now: Date,
  viewerZone: string
): Date {
  const local = zonedParts(now, viewerZone);
  const guess = Date.UTC(local.year, local.month - 1, local.day, hour, 0, 0);
  // Walk a small window so the UTC instant lands on that local hour.
  for (let delta = -16; delta <= 16; delta += 1) {
    const candidate = new Date(guess + delta * 3_600_000);
    const parts = zonedParts(candidate, viewerZone);
    if (
      parts.year === local.year &&
      parts.month === local.month &&
      parts.day === local.day &&
      parts.hour === hour &&
      parts.minute === 0
    ) {
      return candidate;
    }
  }
  const fallback = new Date(now);
  fallback.setHours(hour, 0, 0, 0);
  return fallback;
}

export function formatHourLabel(hour: number): string {
  const suffix = hour >= 12 ? "pm" : "am";
  const face = hour % 12 === 0 ? 12 : hour % 12;
  return `${face}:00 ${suffix}`;
}
