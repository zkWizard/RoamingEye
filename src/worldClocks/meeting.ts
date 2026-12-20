/**
 * How friendly a chosen hour is for a call. Everyday windows:
 * 9am to 6pm is easy, 7am to 9am or 6pm to 10pm is a stretch,
 * and anything later is late night.
 */

export type HourTone = "great" | "stretch" | "late";
export type MeetingTone = "great" | "stretch" | "late";

export function hourTone(hour: number): HourTone {
  if (hour >= 9 && hour < 18) return "great";
  if ((hour >= 7 && hour < 9) || (hour >= 18 && hour < 22)) return "stretch";
  return "late";
}

export function meetingTone(hours: readonly number[]): MeetingTone {
  if (hours.length === 0) return "great";
  const tones = hours.map(hourTone);
  if (tones.includes("late")) return "late";
  if (tones.includes("stretch")) return "stretch";
  return "great";
}

export function meetingLabel(tone: MeetingTone): string {
  if (tone === "great") return "Great for everyone";
  if (tone === "stretch") return "Stretch for someone";
  return "Late night";
}

export function meetingHint(tone: MeetingTone): string {
  if (tone === "great") return "Everyone is in a normal daytime hour.";
  if (tone === "stretch") {
    return "Someone would be on early morning or evening.";
  }
  return "Someone would be up late or very early.";
}
