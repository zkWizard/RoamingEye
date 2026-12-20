/**
 * Read NOAA space weather JSON. Bad rows are dropped, never guessed.
 */

import { clampKp } from "./oval";

export interface KpReading {
  kp: number;
  observedAt: string;
}

export interface OvationSummary {
  observedAt: string | null;
  northEdge: number | null;
  southEdge: number | null;
  peak: number;
}

function asFinite(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

/** Latest planetary Kp from the 3 hour product or the 1 minute feed. */
export function parseKp(payload: unknown): KpReading | null {
  if (!Array.isArray(payload) || payload.length === 0) return null;
  for (let i = payload.length - 1; i >= 0; i -= 1) {
    const row = payload[i];
    if (!row || typeof row !== "object") continue;
    const record = row as Record<string, unknown>;
    const kp =
      asFinite(record.Kp) ??
      asFinite(record.kp) ??
      asFinite(record.estimated_kp) ??
      asFinite(record.kp_index);
    const time =
      typeof record.time_tag === "string"
        ? record.time_tag
        : typeof record.timeTag === "string"
          ? record.timeTag
          : null;
    if (kp === null || !time) continue;
    return { kp: clampKp(kp), observedAt: time };
  }
  return null;
}

/**
 * OVATION aurora grid. Each row is [longitude, latitude, aurora].
 * The edges are the lowest latitude with a usable glow.
 */
export function parseOvation(payload: unknown): OvationSummary | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as Record<string, unknown>;
  const rows = record.coordinates;
  if (!Array.isArray(rows) || rows.length === 0) return null;
  let northEdge: number | null = null;
  let southEdge: number | null = null;
  let peak = 0;
  for (const row of rows) {
    if (!Array.isArray(row) || row.length < 3) continue;
    const lat = asFinite(row[1]);
    const aurora = asFinite(row[2]);
    if (lat === null || aurora === null) continue;
    if (aurora > peak) peak = aurora;
    if (aurora < 8) continue;
    if (lat >= 0) {
      northEdge = northEdge === null ? lat : Math.min(northEdge, lat);
    } else {
      southEdge = southEdge === null ? lat : Math.max(southEdge, lat);
    }
  }
  if (peak <= 0 && northEdge === null && southEdge === null) return null;
  const observedAt =
    typeof record["Observation Time"] === "string"
      ? record["Observation Time"]
      : typeof record["Forecast Time"] === "string"
        ? record["Forecast Time"]
        : null;
  return { observedAt, northEdge, southEdge, peak };
}

/** Turn an OVATION equatorward edge into a Kp like value for the oval. */
export function kpFromOvationEdge(northEdge: number | null): number | null {
  if (northEdge === null || !Number.isFinite(northEdge)) return null;
  // Quiet oval sits near 67. A lower edge means a stronger night.
  const kp = (66.8 - northEdge) / 2.05;
  return clampKp(kp);
}
