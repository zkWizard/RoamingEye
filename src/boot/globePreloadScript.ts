/**
 * Classic script that starts the first globe image during HTML parse.
 *
 * Vite folds every module script in index.html into one graph, and that graph
 * cannot run until three.js has downloaded. A classic script is outside that
 * graph, so the image request overlaps the renderer. The URL has to match
 * `firstGlobeUrl` or the preload is wasted. The catalog below is the same
 * `LAYERS` table, serialized when the config loads.
 */

import { DATA_LATEST, LAYERS, type LayerConfig } from "../lib/timeline.ts";
import { SESSION_STORAGE_KEY } from "../lib/sessionState.ts";
import { snowWaterShowcaseMonth } from "../lib/snowWaterTimeline.ts";
import { snowCoverShowcaseMonth } from "../lib/snowCoverTimeline.ts";
import { smokeDustShowcaseMonth } from "../lib/smokeDustTimeline.ts";
import {
  WATER_FALLBACK_DAYS,
  WATER_MID_MONTH_DAY,
} from "../lib/waterTimeline.ts";

interface PreloadLayer {
  wms: string;
  start: number;
  latest: number;
  static: boolean;
  annual: boolean;
  gaps: number[];
  water: boolean;
}

function ymIndex(year: number, month: number): number {
  return year * 12 + (month - 1);
}

function catalogLayer(layer: LayerConfig): PreloadLayer {
  const latest = layer.latest ?? DATA_LATEST;
  return {
    wms: layer.wmsLayer,
    start: ymIndex(layer.start.year, layer.start.month),
    latest: ymIndex(latest.year, latest.month),
    static: layer.static === true,
    annual: layer.cadence === "annual",
    gaps: (layer.unpublished ?? []).map((ym) => ymIndex(ym.year, ym.month)),
    water: layer.id === "water",
  };
}

/** Source of the head script. No module syntax: it runs as a classic script. */
export function globePreloadSource(): string {
  const layers: Record<string, PreloadLayer> = {};
  for (const [id, layer] of Object.entries(LAYERS)) {
    layers[id] = catalogLayer(layer);
  }
  const json = JSON.stringify(layers).replace(/</g, "\\u003c");
  const waterFallbacks = JSON.stringify(WATER_FALLBACK_DAYS);
  const waterMidDay = String(WATER_MID_MONTH_DAY);
  const sweShowcase = String(
    ymIndex(snowWaterShowcaseMonth().year, snowWaterShowcaseMonth().month)
  );
  const snowShowcase = String(
    ymIndex(snowCoverShowcaseMonth().year, snowCoverShowcaseMonth().month)
  );
  const smokeShowcase = String(
    ymIndex(smokeDustShowcaseMonth().year, smokeDustShowcaseMonth().month)
  );
  const sessionKey = JSON.stringify(SESSION_STORAGE_KEY);
  return `(function () {
  var layers = ${json};
  var waterFallbacks = ${waterFallbacks};
  var waterMidDay = ${waterMidDay};
  var sweShowcase = ${sweShowcase};
  var snowShowcase = ${snowShowcase};
  var smokeShowcase = ${smokeShowcase};
  var sessionKey = ${sessionKey};
  function monthsFor(layer) {
    var gaps = {};
    for (var g = 0; g < layer.gaps.length; g++) gaps[layer.gaps[g]] = true;
    var out = [];
    if (layer.annual) {
      var startYear = Math.floor(layer.start / 12);
      var endYear = Math.floor(layer.latest / 12);
      for (var year = startYear; year <= endYear; year++) {
        var idx = year * 12;
        if (!gaps[idx]) out.push(idx);
      }
      if (out.length === 0) out.push(startYear * 12);
      return out;
    }
    var count = layer.latest - layer.start + 1;
    if (count < 1) count = 1;
    for (var i = count - 1; i >= 0; i--) {
      var month = layer.latest - i;
      if (!gaps[month]) out.push(month);
    }
    return out;
  }
  function nearest(list, target) {
    var best = 0;
    var bestDist = Infinity;
    for (var i = 0; i < list.length; i++) {
      var dist = Math.abs(list[i] - target);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    return best;
  }
  function clamp(list, index, latest) {
    if (list.length === 0) return 0;
    if (list[index] <= latest) return index;
    for (var i = list.length - 1; i >= 0; i--) {
      if (list[i] <= latest) return i;
    }
    return 0;
  }
  function parseHash(hash) {
    var query = hash.charAt(0) === "#" ? hash.slice(1) : hash;
    var params = new URLSearchParams(query);
    var layer = params.get("layer");
    if (!layer || !Object.hasOwn(layers, layer)) layer = null;
    var month = null;
    var match = (params.get("t") || "").match(/^(\\d{4})-(\\d{2})$/);
    if (match) {
      var year = Number(match[1]);
      var mon = Number(match[2]);
      if (year >= 1900 && year <= 2200 && mon >= 1 && mon <= 12) {
        month = year * 12 + (mon - 1);
      }
    }
    return { layer: layer, month: month };
  }
  function parseSession(raw) {
    if (typeof raw !== "string" || raw === "") return { layer: null, month: null };
    var json;
    try {
      json = JSON.parse(raw);
    } catch (e) {
      return { layer: null, month: null };
    }
    if (typeof json !== "object" || json === null || Array.isArray(json)) {
      return { layer: null, month: null };
    }
    var layer = null;
    if (typeof json.layer === "string" && Object.hasOwn(layers, json.layer)) {
      layer = json.layer;
    }
    var month = null;
    var m = json.month;
    if (typeof m === "object" && m !== null) {
      var year = typeof m.year === "number" ? m.year : NaN;
      var mon = typeof m.month === "number" ? m.month : NaN;
      if (
        Number.isInteger(year) &&
        year >= 1900 &&
        year <= 2200 &&
        Number.isInteger(mon) &&
        mon >= 1 &&
        mon <= 12
      ) {
        month = year * 12 + (mon - 1);
      }
    }
    return { layer: layer, month: month };
  }
  function imageUrl(hash, raw) {
    var view = parseHash(hash);
    var layerId = view.layer;
    var month = view.month;
    if (!layerId || month === null) {
      var session = parseSession(raw);
      if (!layerId) layerId = session.layer;
      if (month === null) month = session.month;
    }
    if (!layerId || !Object.hasOwn(layers, layerId)) layerId = "ndvi";
    var layer = layers[layerId];
    var list = monthsFor(layer);
    var index = list.length - 1;
    if (month === null && layerId === "swe") month = sweShowcase;
    if (month === null && layerId === "snow") month = snowShowcase;
    if (month === null && layerId === "aerosol") month = smokeShowcase;
    if (month !== null) index = nearest(list, month);
    index = clamp(list, index, layer.latest);
    var chosen = list[index];
    if (chosen === undefined) chosen = list[list.length - 1];
    var year = Math.floor(chosen / 12);
    var mon = (chosen % 12) + 1;
    var params = new URLSearchParams({
      SERVICE: "WMS",
      REQUEST: "GetMap",
      VERSION: "1.3.0",
      LAYERS: layer.wms,
      CRS: "EPSG:4326",
      BBOX: "-90,-180,90,180",
      WIDTH: "512",
      HEIGHT: "256",
      FORMAT: "image/png",
    });
    params.set("TRANSPARENT", "TRUE");
    if (!layer.static) {
      var day = 1;
      if (layer.water) {
        var key = year + "-" + (mon < 10 ? "0" : "") + mon;
        day = waterFallbacks[key] || waterMidDay;
      }
      params.set(
        "TIME",
        year +
          "-" +
          (mon < 10 ? "0" : "") +
          mon +
          "-" +
          (day < 10 ? "0" : "") +
          day
      );
    }
    return (
      "https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?" +
      params.toString()
    );
  }
  var stored = null;
  try {
    stored = localStorage.getItem(sessionKey);
  } catch (e) {
    stored = null;
  }
  var link = document.createElement("link");
  link.rel = "preload";
  // as=fetch, not as=image. The globe loads this URL with fetch(), and Chrome
  // will not reuse an image preload for that. A missed match downloads it twice.
  link.as = "fetch";
  link.href = imageUrl(location.hash, stored);
  link.crossOrigin = "anonymous";
  link.setAttribute("fetchpriority", "high");
  document.head.appendChild(link);
})();
`;
}
