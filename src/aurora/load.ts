/**
 * Live NOAA Kp and OVATION, with a fast timeout and a typical night
 * if the network is slow or offline.
 */

import { fetchJson, isOnline } from "../lib/net";
import { fallbackKp, fallbackObservedAt } from "./fallback";
import { buildForecast, type AuroraForecast } from "./forecast";
import { clampKp } from "./oval";
import { kpFromOvationEdge, parseKp, parseOvation } from "./parse";

export const KP_URL =
  "https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json";
export const OVATION_URL =
  "https://services.swpc.noaa.gov/json/ovation_aurora_latest.json";

export const AURORA_TIMEOUT_MS = 2800;

export interface AuroraLoadDeps {
  fetchJson?: (url: string) => Promise<unknown>;
  now?: () => Date;
  online?: () => boolean;
}

async function readJson(
  url: string,
  deps: AuroraLoadDeps
): Promise<unknown | null> {
  const fetchBody =
    deps.fetchJson ??
    ((target: string) =>
      fetchJson(target, { retries: 0, timeoutMs: AURORA_TIMEOUT_MS }));
  try {
    return await fetchBody(url);
  } catch {
    return null;
  }
}

export async function loadAuroraForecast(
  deps: AuroraLoadDeps = {}
): Promise<AuroraForecast> {
  const now = deps.now?.() ?? new Date();
  const online = deps.online ?? isOnline;
  if (!online()) {
    return buildForecast({
      kp: fallbackKp(now),
      source: "fallback",
      observedAt: fallbackObservedAt(now),
    });
  }

  const [kpPayload, ovationPayload] = await Promise.all([
    readJson(KP_URL, deps),
    readJson(OVATION_URL, deps),
  ]);

  const kpReading = parseKp(kpPayload);
  const ovation = parseOvation(ovationPayload);
  const ovationKp = ovation ? kpFromOvationEdge(ovation.northEdge) : null;

  if (kpReading || ovationKp !== null) {
    const kp = clampKp(
      kpReading && ovationKp !== null
        ? Math.max(kpReading.kp, ovationKp)
        : (kpReading?.kp ?? ovationKp ?? fallbackKp(now))
    );
    return buildForecast({
      kp,
      source: "live",
      observedAt:
        kpReading?.observedAt ?? ovation?.observedAt ?? fallbackObservedAt(now),
    });
  }

  return buildForecast({
    kp: fallbackKp(now),
    source: "fallback",
    observedAt: fallbackObservedAt(now),
  });
}
