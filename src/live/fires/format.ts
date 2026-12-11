import type { FireDetection, FirePerimeter } from "./types";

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

const SATELLITES: Record<string, string> = {
  N20: "NOAA-20",
  N21: "NOAA-21",
  N: "Suomi NPP",
  SNPP: "Suomi NPP",
};

/** Postal codes the WFIGS feed uses on attr_POOState. */
const STATES: Record<string, string> = {
  AL: "Alabama",
  AK: "Alaska",
  AZ: "Arizona",
  AR: "Arkansas",
  CA: "California",
  CO: "Colorado",
  CT: "Connecticut",
  DE: "Delaware",
  DC: "District of Columbia",
  FL: "Florida",
  GA: "Georgia",
  HI: "Hawaii",
  ID: "Idaho",
  IL: "Illinois",
  IN: "Indiana",
  IA: "Iowa",
  KS: "Kansas",
  KY: "Kentucky",
  LA: "Louisiana",
  ME: "Maine",
  MD: "Maryland",
  MA: "Massachusetts",
  MI: "Michigan",
  MN: "Minnesota",
  MS: "Mississippi",
  MO: "Missouri",
  MT: "Montana",
  NE: "Nebraska",
  NV: "Nevada",
  NH: "New Hampshire",
  NJ: "New Jersey",
  NM: "New Mexico",
  NY: "New York",
  NC: "North Carolina",
  ND: "North Dakota",
  OH: "Ohio",
  OK: "Oklahoma",
  OR: "Oregon",
  PA: "Pennsylvania",
  RI: "Rhode Island",
  SC: "South Carolina",
  SD: "South Dakota",
  TN: "Tennessee",
  TX: "Texas",
  UT: "Utah",
  VT: "Vermont",
  VA: "Virginia",
  WA: "Washington",
  WV: "West Virginia",
  WI: "Wisconsin",
  WY: "Wyoming",
};

export function stateName(code: string | null): string | null {
  if (!code) return null;
  const postal = code.replace(/^US-/i, "").toUpperCase();
  return STATES[postal] ?? null;
}

export function formatAcquired(
  date: string | null,
  time: string | null
): string {
  if (!date) return "Not reported";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return date;
  const month = MONTHS[Number(match[2]) - 1];
  if (!month) return date;
  const day = String(Number(match[3]));
  const dateText = `${day} ${month} ${match[1]}`;
  const parts = clockParts(time);
  if (!parts) return dateText;
  return `${dateText} at ${clockWords(parts.hours, parts.minutes)}`;
}

export function formatEpochMs(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return "Not reported";
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return "Not reported";
  const month = MONTHS[date.getUTCMonth()];
  return `${date.getUTCDate()} ${month} ${date.getUTCFullYear()} at ${clockWords(date.getUTCHours(), date.getUTCMinutes())}`;
}

export function formatAcres(acres: number | null): string {
  if (acres === null || !Number.isFinite(acres) || acres <= 0) {
    return "Not reported";
  }
  const miles = acres / 640;
  if (miles < 0.5) return "Less than a square mile";
  if (miles < 10) {
    const rounded = Math.round(miles * 10) / 10;
    return `About ${rounded} square ${rounded === 1 ? "mile" : "miles"}`;
  }
  return `About ${groupDigits(Math.round(miles))} square miles`;
}

export function formatHeat(frp: number | null): string {
  if (frp === null || !Number.isFinite(frp) || frp < 0) return "Not reported";
  if (frp < 5) return "A small hot spot";
  if (frp < 20) return "A noticeable hot spot";
  if (frp < 50) return "A large hot spot";
  return "A very large hot spot";
}

export function formatConfidence(value: string | null): string {
  if (!value) return "Not reported";
  const key = value.trim().toLowerCase();
  if (key === "low" || key === "l") return "Not very sure";
  if (key === "nominal" || key === "n") return "Fairly sure";
  if (key === "high" || key === "h") return "Very sure";
  return value.trim();
}

export function satelliteName(code: string | null): string | null {
  if (!code) return null;
  return SATELLITES[code.trim().toUpperCase()] ?? code.trim();
}

export function detectionTitle(): string {
  return "Hot spot";
}

export function detectionFields(
  detection: FireDetection
): { label: string; value: string }[] {
  return [
    { label: "Heat", value: formatHeat(detection.frp) },
    {
      label: "Seen",
      value: formatAcquired(detection.acquiredDate, detection.acquiredTime),
    },
    { label: "How sure", value: formatConfidence(detection.confidence) },
  ];
}

export function detectionNote(detection: FireDetection): string {
  const when =
    detection.dayNight === "D"
      ? "in daylight"
      : detection.dayNight === "N"
        ? "at night"
        : null;
  const sat = satelliteName(detection.satellite);
  let lead = "";
  if (when && sat) lead = `Seen ${when} by the ${sat} satellite. `;
  else if (sat) lead = `Seen by the ${sat} satellite. `;
  else if (when) lead = `Seen ${when}. `;
  return `${lead}A hot spot is not always a wildfire.`;
}

export function perimeterFields(
  perimeter: FirePerimeter
): { label: string; value: string }[] {
  const fields = [
    { label: "Area", value: formatAcres(perimeter.acres) },
    { label: "Seen", value: formatEpochMs(perimeter.discoveredMs) },
    { label: "How sure", value: "Mapped by fire crews" },
  ];
  const where = stateName(perimeter.stateCode);
  if (where) fields.push({ label: "Where", value: where });
  return fields;
}

export function perimeterNote(perimeter: FirePerimeter): string {
  let contained = "";
  if (perimeter.containedPct === 100) contained = "Fully under control. ";
  else if (perimeter.containedPct !== null) {
    contained = `About ${Math.round(perimeter.containedPct)} percent is under control. `;
  }
  return `${contained}The outline was drawn by U.S. fire crews.`;
}

/**
 * When the hot-spot pass was acquired. Uses the newest clock in the
 * tiles. A day with no clock is noon UTC, the middle of that composite,
 * so "today" is not called late just because midnight was 12 hours ago.
 */
export function firesUpdatedAtMs(input: {
  date: string | null;
  detections: readonly {
    acquiredDate: string | null;
    acquiredTime: string | null;
  }[];
}): number | null {
  let newest: number | null = null;
  for (const detection of input.detections) {
    const clock = clockParts(detection.acquiredTime);
    if (!clock) continue;
    const instant = dayInstant(
      detection.acquiredDate,
      clock.hours,
      clock.minutes
    );
    if (instant === null) continue;
    if (newest === null || instant > newest) newest = instant;
  }
  if (newest !== null) return newest;
  return dayInstant(input.date, 12, 0);
}

function clockParts(
  time: string | null
): { hours: number; minutes: number } | null {
  if (!time) return null;
  const clock = /^(\d{1,2}):(\d{2})/.exec(time.trim());
  if (clock) {
    return { hours: Number(clock[1]), minutes: Number(clock[2]) };
  }
  const compact = /^(\d{3,4})$/.exec(time.trim());
  if (!compact) return null;
  const digits = compact[1]!.padStart(4, "0");
  return {
    hours: Number(digits.slice(0, 2)),
    minutes: Number(digits.slice(2)),
  };
}

function dayInstant(
  date: string | null,
  hours: number,
  minutes: number
): number | null {
  if (!date) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return null;
  if (hours > 23 || minutes > 59) return null;
  return Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    hours,
    minutes
  );
}

export function firesStatus(input: {
  detections: number;
  perimeters: number;
  date: string | null;
  perimetersFailed: boolean;
}): string {
  const when = input.date ? formatAcquired(input.date, null) : null;
  const spots =
    input.detections > 0
      ? `${countPhrase(input.detections, "hot spot", "hot spots")}${
          when ? ` on ${when}` : ""
        }`
      : "No satellite hot spots in the latest pass";
  if (input.perimetersFailed) {
    return input.detections > 0
      ? `${spots}. US fire outlines did not load.`
      : "US fire outlines did not load.";
  }
  if (input.perimeters > 0 && input.detections > 0) {
    return `${spots}, and ${countPhrase(input.perimeters, "US fire outline", "US fire outlines")}`;
  }
  if (input.perimeters > 0) {
    return `${countPhrase(input.perimeters, "US fire outline", "US fire outlines")}. ${spots}.`;
  }
  if (input.detections > 0) return spots;
  return "No active fires in the latest pass";
}

function clockWords(hours: number, minutes: number): string {
  const hour12 = hours % 12 || 12;
  const part =
    hours < 5
      ? "at night"
      : hours < 12
        ? "in the morning"
        : hours < 17
          ? "in the afternoon"
          : hours < 21
            ? "in the evening"
            : "at night";
  return `${hour12}:${pad(minutes)} ${part}, world time`;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function groupDigits(value: number): string {
  const [whole, frac] = String(value).split(".");
  const grouped = whole!.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return frac ? `${grouped}.${frac}` : grouped;
}

function countPhrase(count: number, singular: string, plural: string): string {
  return `${groupDigits(count)} ${count === 1 ? singular : plural}`;
}
