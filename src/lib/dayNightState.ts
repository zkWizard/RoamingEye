/**
 * Day and Night mode: clock labels, the 24 hour slider, and the strip state.
 * Pure so the unit tests can run without a document.
 */

export type DayNightPhase = "off" | "live" | "scrub" | "play";

export interface DayNightState {
  phase: DayNightPhase;
  /** UTC minutes from midnight, in [0, 1440). Used while scrubbing or playing. */
  minutes: number;
}

export type DayNightEvent =
  | { type: "open"; now: Date }
  | { type: "close" }
  | { type: "play" }
  | { type: "pause" }
  | { type: "now"; now: Date }
  | { type: "slide"; minutes: number }
  | { type: "tick"; now: Date; deltaMinutes: number }
  | { type: "sync"; now: Date };

const DAY_MINUTES = 1440;

export const INITIAL_DAY_NIGHT: DayNightState = {
  phase: "off",
  minutes: 0,
};

export function utcMinutesOfDay(date: Date): number {
  return (
    date.getUTCHours() * 60 +
    date.getUTCMinutes() +
    date.getUTCSeconds() / 60 +
    date.getUTCMilliseconds() / 60000
  );
}

/** Minutes after local midnight, so the sun bar can follow the visitor clock. */
export function localMinutesOfDay(date: Date): number {
  return (
    date.getHours() * 60 +
    date.getMinutes() +
    date.getSeconds() / 60 +
    date.getMilliseconds() / 60000
  );
}

export function wrapDayMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return 0;
  const wrapped = minutes % DAY_MINUTES;
  return wrapped < 0 ? wrapped + DAY_MINUTES : wrapped;
}

/** Instant on the UTC day of `base`, at `minutes` after midnight. */
export function dateFromUtcMinutes(base: Date, minutes: number): Date {
  const wrapped = wrapDayMinutes(minutes);
  const hour = Math.floor(wrapped / 60);
  const minute = Math.floor(wrapped % 60);
  const second = Math.round((wrapped - hour * 60 - minute) * 60);
  return new Date(
    Date.UTC(
      base.getUTCFullYear(),
      base.getUTCMonth(),
      base.getUTCDate(),
      hour,
      minute,
      second
    )
  );
}

/** Instant on the local day of `base`, at `minutes` after local midnight. */
export function dateFromLocalMinutes(base: Date, minutes: number): Date {
  const wrapped = wrapDayMinutes(minutes);
  const hour = Math.floor(wrapped / 60);
  const minute = Math.floor(wrapped % 60);
  const second = Math.round((wrapped - hour * 60 - minute) * 60);
  return new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate(),
    hour,
    minute,
    second
  );
}

function clockParts(
  date: Date,
  utc: boolean
): { hour: number; minute: number } {
  return utc
    ? { hour: date.getUTCHours(), minute: date.getUTCMinutes() }
    : { hour: date.getHours(), minute: date.getMinutes() };
}

function formatClock(hour24: number, minute: number): string {
  const suffix = hour24 >= 12 ? "pm" : "am";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

/** "3:42 pm world time" */
export function formatUtcClock(date: Date): string {
  const { hour, minute } = clockParts(date, true);
  return `${formatClock(hour, minute)} world time`;
}

/** "10:42 am your time" */
export function formatLocalClock(date: Date): string {
  const { hour, minute } = clockParts(date, false);
  return `${formatClock(hour, minute)} your time`;
}

/** Slider label, "3:42 pm". */
export function formatSliderClock(minutes: number): string {
  const wrapped = wrapDayMinutes(minutes);
  const hour = Math.floor(wrapped / 60);
  const minute = Math.floor(wrapped % 60);
  return formatClock(hour, minute);
}

/** Spoken slider value, "3:42 pm world time". */
export function formatSliderWorldClock(minutes: number): string {
  return `${formatSliderClock(minutes)} world time`;
}

/** Spoken slider value, "3:42 pm your time". */
export function formatSliderLocalClock(minutes: number): string {
  return `${formatSliderClock(minutes)} your time`;
}

/**
 * How far the shown clock sits from real time.
 * "Live now", "2 hours later", "40 minutes earlier".
 * Whole hours drop leftover minutes so the line stays easy to read.
 */
export function formatTimeOffset(live: Date, shown: Date): string {
  const deltaMin = Math.round((shown.getTime() - live.getTime()) / 60000);
  if (Math.abs(deltaMin) < 1) return "Live now";
  const later = deltaMin > 0;
  const abs = Math.abs(deltaMin);
  const hours = Math.floor(abs / 60);
  const minutes = abs % 60;
  const amount =
    hours > 0
      ? hours === 1
        ? "1 hour"
        : `${hours} hours`
      : minutes === 1
        ? "1 minute"
        : `${minutes} minutes`;
  return `${amount} ${later ? "later" : "earlier"}`;
}

/** One plain line under the title. */
export const DAY_NIGHT_LEAD = "The bright side is day. The dark side is night.";

/** Wide enough to keep a city and the day and night line in view. */
export const CITY_FLY_DISTANCE = 2.4;

/** Opening pull-back so both sides of Earth stay on screen. */
export const OPEN_DISTANCE_DESK = 2.45;
export const OPEN_DISTANCE_PHONE = 3.25;

export function shownInstant(state: DayNightState, now: Date): Date {
  if (state.phase === "off" || state.phase === "live") return now;
  return dateFromUtcMinutes(now, state.minutes);
}

export function reduceDayNight(
  state: DayNightState,
  event: DayNightEvent
): DayNightState {
  switch (event.type) {
    case "open":
      return { phase: "live", minutes: utcMinutesOfDay(event.now) };
    case "close":
      return { phase: "off", minutes: state.minutes };
    case "play":
      if (state.phase === "off") return state;
      return { phase: "play", minutes: state.minutes };
    case "pause":
      if (state.phase !== "play") return state;
      return { phase: "scrub", minutes: state.minutes };
    case "now":
      if (state.phase === "off") return state;
      return { phase: "live", minutes: utcMinutesOfDay(event.now) };
    case "slide":
      if (state.phase === "off") return state;
      return { phase: "scrub", minutes: wrapDayMinutes(event.minutes) };
    case "tick": {
      if (state.phase === "live") {
        return { phase: "live", minutes: utcMinutesOfDay(event.now) };
      }
      if (state.phase !== "play") return state;
      return {
        phase: "play",
        minutes: wrapDayMinutes(state.minutes + event.deltaMinutes),
      };
    }
    case "sync":
      if (state.phase !== "live") return state;
      return { phase: "live", minutes: utcMinutesOfDay(event.now) };
    default:
      return state;
  }
}

export function isDayNightOpen(state: DayNightState): boolean {
  return state.phase !== "off";
}

export function playButtonLabel(state: DayNightState): string {
  return state.phase === "play" ? "Pause" : "Play the day";
}
