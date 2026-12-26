import { isLookId, type LookId } from "../fx/looks";
import { ISS_NORAD_ID } from "./search/satellites";
import { parseDateQuery } from "./search/dates";
import type { SearchAction } from "./search/provider";
import { PLAIN_LAYER_NAMES } from "./plainLanguage";
import { LAYERS, type LayerId } from "./timeline";

/**
 * Steps in a link, the same ones the command bar already runs.
 *
 * `#do=layer:wind;look:nvg;fly:everest;tilt:60;time:2026-11`
 *
 * The list is one hash field, so it can sit beside a share link
 * (`#layer=ndvi&t=2024-08&do=look:nvg`). Semicolons stay inside the
 * value. Unknown steps are kept as skips so the caller can say so,
 * and the rest still run. See docs/actions.md.
 */

/** Same angle as the Tilt command (cameraPose PITCH_3D_DEG). */
const TILT_ON_DEG = 55;
/** Same ceiling as a shared pitch (cameraPose PITCH_MAX_DEG). */
const TILT_MAX_DEG = 80;
/** A hash is untrusted. Eight steps is enough for a real link. */
const MAX_STEPS = 8;
const DO_MAX = 800;

export { TILT_ON_DEG, TILT_MAX_DEG };

export type ActionStep =
  | {
      ok: true;
      verb: "layer" | "look" | "fly" | "orbit" | "track";
      action: SearchAction;
    }
  | { ok: true; verb: "tilt"; degrees: number }
  | { ok: true; verb: "time"; year: number; month: number }
  | { ok: false; raw: string; message: string };

/**
 * Live toolbar ids, plus the names a link is likely to use.
 * Keys are `token()` output: lowercase, with punctuation removed.
 * Fires, earthquakes, cyclones, wind, and Today's Earth are overlays.
 * The monthly layer underneath stays selected.
 */
const OVERLAYS: Readonly<Record<string, string>> = {
  wind: "weather",
  weather: "weather",
  animatedwind: "weather",
  livewind: "weather",
  weathernow: "weather",
  fires: "fires",
  fire: "fires",
  wildfires: "fires",
  activefires: "fires",
  quakes: "quakes",
  quake: "quakes",
  earthquake: "quakes",
  earthquakes: "quakes",
  cyclones: "cyclones",
  cyclone: "cyclones",
  todayearth: "today-earth",
  todaysearth: "today-earth",
  truecolour: "today-earth",
  truecolor: "today-earth",
};

/**
 * Names the command bar accepts that are not the layer id or the plain name.
 * `greenness`, `smokeanddustintheair`, and `snowandice` are previous plain
 * names, so an old action link still opens the same layer.
 */
const LAYER_EXTRAS: Readonly<Record<string, LayerId>> = {
  vegetation: "ndvi",
  greenness: "ndvi",
  rain: "precip",
  rainandsnow: "precip",
  precipitation: "precip",
  temperature: "airtemp",
  airtemperature: "airtemp",
  smoke: "aerosol",
  dust: "aerosol",
  smokeanddustintheair: "aerosol",
  landshape: "terrain",
  snowandice: "snow",
  nightlights: "nightlights",
  citylights: "nightlights",
};

const LOOKS: Readonly<Record<string, LookId>> = {
  nvg: "night",
  night: "night",
  nightvision: "night",
  thermal: "thermal",
  heat: "thermal",
  noir: "noir",
  crt: "crt",
  retro: "crt",
  retrocrt: "crt",
  blueprint: "blueprint",
  natural: "natural",
  off: "natural",
};

function token(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "");
}

function skip(raw: string, message: string): ActionStep {
  return { ok: false, raw, message };
}

/**
 * The `do` field, or null when this hash is not an action link.
 * `+` is a space. A broken escape is kept as written.
 */
export function readDoList(hash: string): string | null {
  const body = hash.startsWith("#") ? hash.slice(1) : hash;
  const match = /(?:^|&)do=([^&]*)/.exec(body);
  if (!match) return null;
  const raw = match[1].replace(/\+/g, " ");
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function layerStep(raw: string, arg: string): ActionStep {
  const key = token(arg);
  const overlay = OVERLAYS[key];
  if (overlay) {
    return {
      ok: true,
      verb: "layer",
      action: { type: "overlay", overlayId: overlay },
    };
  }
  if (Object.hasOwn(LAYERS, key)) {
    return {
      ok: true,
      verb: "layer",
      action: { type: "layer", layerId: key },
    };
  }
  for (const [id, name] of Object.entries(PLAIN_LAYER_NAMES)) {
    if (token(name) === key) {
      return {
        ok: true,
        verb: "layer",
        action: { type: "layer", layerId: id },
      };
    }
  }
  const extra = LAYER_EXTRAS[key];
  if (extra) {
    return {
      ok: true,
      verb: "layer",
      action: { type: "layer", layerId: extra },
    };
  }
  return skip(raw, "Couldn't find that layer.");
}

function lookStep(raw: string, arg: string): ActionStep {
  const key = token(arg);
  if (key === "cinematic" || key === "film") {
    return { ok: true, verb: "look", action: { type: "finish", on: true } };
  }
  const lookId = LOOKS[key];
  if (!lookId || !isLookId(lookId)) return skip(raw, "Couldn't use that look.");
  return { ok: true, verb: "look", action: { type: "look", lookId } };
}

function flyStep(raw: string, arg: string): ActionStep {
  if (arg.length < 2) return skip(raw, "Couldn't find that place.");
  return {
    ok: true,
    verb: "fly",
    action: { type: "fly-query", query: arg },
  };
}

function tiltStep(raw: string, arg: string): ActionStep {
  if (token(arg) === "on") {
    return { ok: true, verb: "tilt", degrees: TILT_ON_DEG };
  }
  const degrees = Number(arg);
  if (!Number.isFinite(degrees) || degrees < 0 || degrees > TILT_MAX_DEG) {
    return skip(raw, "Couldn't use that tilt.");
  }
  return { ok: true, verb: "tilt", degrees };
}

function timeStep(raw: string, arg: string): ActionStep {
  const iso = /^(\d{4})-(\d{2})(?:-\d{2})?$/.exec(arg);
  if (iso) {
    const year = Number(iso[1]);
    const month = Number(iso[2]);
    if (year >= 1900 && year <= 2200 && month >= 1 && month <= 12) {
      return { ok: true, verb: "time", year, month };
    }
    return skip(raw, "Couldn't use that month.");
  }
  const parsed = parseDateQuery(arg);
  if (!parsed) return skip(raw, "Couldn't use that month.");
  return { ok: true, verb: "time", year: parsed.year, month: parsed.month };
}

function orbitStep(raw: string, arg: string): ActionStep {
  if (token(arg) === "here") {
    return { ok: true, verb: "orbit", action: { type: "orbit" } };
  }
  if (arg.length < 2) return skip(raw, "Couldn't find that place.");
  return {
    ok: true,
    verb: "orbit",
    action: { type: "orbit", query: arg },
  };
}

function trackStep(raw: string, arg: string): ActionStep {
  const key = token(arg);
  if (key === "iss" || key === "spacestation") {
    return {
      ok: true,
      verb: "track",
      action: { type: "satellite", noradId: ISS_NORAD_ID, name: "ISS" },
    };
  }
  return skip(raw, "Couldn't follow that.");
}

function parseOne(raw: string): ActionStep {
  const colon = raw.indexOf(":");
  if (colon <= 0) return skip(raw, `Couldn't do ${raw}.`);
  const verb = raw.slice(0, colon).trim().toLowerCase();
  const arg = raw.slice(colon + 1).trim();
  if (!arg) return skip(raw, `Couldn't do ${verb}.`);
  switch (verb) {
    case "layer":
      return layerStep(raw, arg);
    case "look":
      return lookStep(raw, arg);
    case "fly":
      return flyStep(raw, arg);
    case "tilt":
      return tiltStep(raw, arg);
    case "time":
      return timeStep(raw, arg);
    case "orbit":
      return orbitStep(raw, arg);
    case "track":
      return trackStep(raw, arg);
    default:
      return skip(raw, `Couldn't do ${verb}.`);
  }
}

/**
 * Steps for a hash. Null when there is no `do` field, so a share link
 * is left alone. An empty `do` is an empty list.
 */
export function parseActionHash(hash: string): ActionStep[] | null {
  const list = readDoList(hash);
  if (list === null) return null;
  if (list.length > DO_MAX) {
    return [
      {
        ok: false,
        raw: "do",
        message: "Couldn't read the steps in this link.",
      },
    ];
  }
  const parts = list
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  const steps = parts.slice(0, MAX_STEPS).map(parseOne);
  if (parts.length > MAX_STEPS) {
    steps.push({
      ok: false,
      raw: "do",
      message: "Couldn't do the rest of the steps.",
    });
  }
  return steps;
}

/** One plain sentence, or null when every step worked. */
export function actionNote(messages: readonly string[]): string | null {
  if (messages.length === 0) return null;
  if (messages.length === 1) return messages[0] ?? null;
  return `Couldn't do ${messages.length} steps in this link.`;
}

/** True when this step flies the camera and the next step should wait. */
export function stepMovesCamera(step: ActionStep): boolean {
  if (!step.ok) return false;
  if (step.verb === "fly") return true;
  return (
    step.verb === "orbit" &&
    step.action.type === "orbit" &&
    step.action.query !== undefined
  );
}
