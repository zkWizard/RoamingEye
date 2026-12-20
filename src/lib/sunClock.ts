/**
 * Wall clock for the sun, unless Day and Night mode is scrubbing a time.
 * The lighting chunk reads this. The panel writes it. Nothing here draws.
 */

let overrideMs: number | null = null;
let goldenHour = false;

type ClockListener = () => void;
const listeners = new Set<ClockListener>();

function notify(): void {
  for (const listener of listeners) listener();
}

/** Instant the globe should light for. */
export function sunClockNow(): Date {
  return overrideMs == null ? new Date() : new Date(overrideMs);
}

/** Pin the sun to `date`, or pass null to follow the real clock again. */
export function setSunClock(date: Date | null): void {
  overrideMs = date == null ? null : date.getTime();
  notify();
}

export function sunClockIsLive(): boolean {
  return overrideMs == null;
}

export function setGoldenHour(on: boolean): void {
  goldenHour = on;
  notify();
}

export function goldenHourOn(): boolean {
  return goldenHour;
}

export function onSunClockChange(listener: ClockListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
