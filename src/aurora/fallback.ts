/**
 * A typical night when live space weather is missing or slow.
 * Equinox months run a little higher, and the value stays in the
 * calm to moderate range so the globe never invents a storm.
 */

import { clampKp } from "./oval";

export function fallbackKp(now: Date = new Date()): number {
  const month = now.getUTCMonth();
  let kp = 2;
  // March, April, September, and October are often a bit livelier.
  if (month === 2 || month === 3 || month === 8 || month === 9) kp += 0.8;
  const hour = now.getUTCHours();
  // Late evening UTC is a common viewing window for Europe.
  if (hour >= 20 || hour <= 2) kp += 0.3;
  return clampKp(Math.min(3.4, kp));
}

export function fallbackObservedAt(now: Date = new Date()): string {
  return now.toISOString();
}
