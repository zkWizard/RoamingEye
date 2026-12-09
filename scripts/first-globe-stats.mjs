/**
 * Pure helpers for the phone first-globe timer.
 *
 * The browser run lives in measure-first-globe.mjs. These stay free of
 * Playwright so a unit test can lock the median, the scorecard label, and
 * the phone profile.
 */

/** CSS pixels. Device pixel ratio 2 is applied by the browser run. */
export const PHONE_VIEW = { width: 390, height: 844 };

/** Chrome's mobile CPU slowdown. 1 leaves the CPU alone. */
export const CPU_THROTTLE = 4;

/** Odd, so the median is one of the samples. Kept inside 5 to 10. */
export const RUNS_DEFAULT = 7;

/** NASA GIBS hosts the first globe image can come from, including the fallback. */
const GIBS_HOSTS = new Set([
  "gibs.earthdata.nasa.gov",
  "gibs-a.earthdata.nasa.gov",
]);

/**
 * True when the request URL's host is NASA GIBS. A substring match is not
 * enough: the name can sit in a query on some other host.
 * @param {string} url
 */
export function isGibsRequest(url) {
  try {
    return GIBS_HOSTS.has(new URL(url).hostname);
  } catch {
    return false;
  }
}

/**
 * Fast 4G as this repo already measured it (docs/speed-dec7-preview):
 * 165 ms latency, about 1.0 MB/s down, about 0.17 MB/s up.
 * Throughputs are bytes per second, which is what Chrome DevTools expects.
 */
export function networkConditions(mode) {
  if (mode === "off" || mode === "0" || mode === "none") return null;
  if (mode == null || mode === "" || mode === "fast4g") {
    return {
      offline: false,
      latency: 165,
      downloadThroughput: 1024 * 1024,
      uploadThroughput: Math.round(0.17 * 1024 * 1024),
      connectionType: "cellular4g",
    };
  }
  throw new Error("FIRST_GLOBE_NET must be fast4g or off");
}

/**
 * @param {number[]} values
 * @returns {number}
 */
export function median(values) {
  if (!Array.isArray(values) || values.length === 0) {
    throw new Error("median needs at least one sample");
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * One decimal second, matching the scorecard ("0.8s", "2.7s").
 * @param {number} ms
 */
export function formatCurtain(ms) {
  if (!Number.isFinite(ms) || ms < 0) {
    throw new Error("curtain time must be zero or more milliseconds");
  }
  const tenths = Math.round(ms / 100);
  return `${(tenths / 10).toFixed(1)}s`;
}

/**
 * @param {string | undefined} raw
 * @returns {number}
 */
export function parseRunCount(raw) {
  if (raw == null || raw === "") return RUNS_DEFAULT;
  if (!/^\d+$/.test(String(raw))) {
    throw new Error("FIRST_GLOBE_RUNS must be an integer from 5 to 10");
  }
  const count = Number(raw);
  if (count < 5 || count > 10) {
    throw new Error("FIRST_GLOBE_RUNS must be an integer from 5 to 10");
  }
  return count;
}

/**
 * @param {string | undefined} raw
 * @returns {number}
 */
export function parseCpuRate(raw) {
  if (raw == null || raw === "") return CPU_THROTTLE;
  if (!/^\d+$/.test(String(raw))) {
    throw new Error("FIRST_GLOBE_CPU must be an integer from 1 to 10");
  }
  const rate = Number(raw);
  if (rate < 1 || rate > 10) {
    throw new Error("FIRST_GLOBE_CPU must be an integer from 1 to 10");
  }
  return rate;
}
