import { pickSunCities, terminatorView } from "../lib/citySunlight";
import {
  INITIAL_DAY_NIGHT,
  formatLocalClock,
  formatSliderClock,
  formatTimeOffset,
  formatUtcClock,
  isDayNightOpen,
  playButtonLabel,
  reduceDayNight,
  shownInstant,
  utcMinutesOfDay,
  type DayNightState,
} from "../lib/dayNightState";
import { setGoldenHour, setSunClock } from "../lib/sunClock";
import { claimExperience, registerExperience } from "./experienceExclusive";

/**
 * Compact Day and Night strip. Loaded only after the one-tap control or a
 * matching search, so the first script stays small.
 */

export interface DayNightHost {
  flyTo: (lat: number, lon: number, distance: number) => void;
  onOpen?: () => void;
}

const PLAY_DAY_MS = 24000;

let host: DayNightHost | null = null;
let root: HTMLElement | null = null;
let state: DayNightState = INITIAL_DAY_NIGHT;
let playStarted = 0;
let playOriginMs = 0;
let frame = 0;
let cityStamp = "";

function ensureRoot(): HTMLElement {
  if (root) return root;
  const strip = document.createElement("aside");
  strip.id = "day-night-strip";
  strip.className = "day-night-strip";
  strip.hidden = true;
  strip.setAttribute("role", "region");
  strip.setAttribute("aria-label", "Day and night");
  strip.innerHTML = `
    <div class="day-night-strip__head">
      <p class="day-night-strip__clocks">
        <span class="day-night-strip__utc"></span>
        <span class="day-night-strip__local"></span>
      </p>
      <p class="day-night-strip__offset"></p>
      <button type="button" class="day-night-strip__close" aria-label="Close day and night">Close</button>
    </div>
    <label class="day-night-strip__slide">
      <span class="day-night-strip__hint">Slide to watch sunlight move around Earth</span>
      <input class="day-night-strip__range" type="range" min="0" max="1439" step="1" />
    </label>
    <div class="day-night-strip__actions">
      <button type="button" class="day-night-strip__play">Play 24h</button>
      <button type="button" class="day-night-strip__now">Now</button>
    </div>
    <div class="day-night-strip__cities" role="group" aria-label="Cities in this light"></div>
  `;
  document.body.append(strip);

  strip
    .querySelector(".day-night-strip__close")
    ?.addEventListener("click", () => {
      closeDayNight();
    });
  strip
    .querySelector(".day-night-strip__play")
    ?.addEventListener("click", () => {
      if (state.phase === "play") apply({ type: "pause" });
      else apply({ type: "play" });
    });
  strip
    .querySelector(".day-night-strip__now")
    ?.addEventListener("click", () => {
      apply({ type: "now", now: new Date() });
    });
  const range = strip.querySelector(".day-night-strip__range");
  range?.addEventListener("input", () => {
    if (!(range instanceof HTMLInputElement)) return;
    apply({ type: "slide", minutes: Number(range.value) });
  });
  root = strip;
  return strip;
}

function apply(event: Parameters<typeof reduceDayNight>[1]): void {
  state = reduceDayNight(state, event);
  syncClock();
  paint();
  if (state.phase === "play") startPlay();
  else stopPlay();
}

function syncClock(): void {
  if (!isDayNightOpen(state) || state.phase === "live") {
    setSunClock(null);
    return;
  }
  setSunClock(shownInstant(state, new Date()));
}

function paint(): void {
  const strip = ensureRoot();
  const open = isDayNightOpen(state);
  strip.hidden = !open;
  document.body.classList.toggle("day-night-open", open);
  const toggle = document.querySelector("#day-night-toggle");
  if (toggle instanceof HTMLButtonElement) {
    toggle.setAttribute("aria-pressed", String(open));
  }
  if (!open) return;

  const now = new Date();
  const shown = shownInstant(state, now);
  const utc = strip.querySelector(".day-night-strip__utc");
  const local = strip.querySelector(".day-night-strip__local");
  const offset = strip.querySelector(".day-night-strip__offset");
  const play = strip.querySelector(".day-night-strip__play");
  const range = strip.querySelector(".day-night-strip__range");
  const hint = strip.querySelector(".day-night-strip__hint");
  if (utc) utc.textContent = formatUtcClock(shown);
  if (local) local.textContent = formatLocalClock(shown);
  if (offset) offset.textContent = formatTimeOffset(now, shown);
  if (play) play.textContent = playButtonLabel(state);
  if (range instanceof HTMLInputElement) {
    range.value = String(Math.round(state.minutes) % 1440);
    range.setAttribute("aria-valuetext", formatSliderClock(state.minutes));
  }
  if (hint) hint.textContent = "Slide to watch sunlight move around Earth";
  paintCities(shown);
}

function paintCities(when: Date): void {
  const strip = ensureRoot();
  const row = strip.querySelector(".day-night-strip__cities");
  if (!(row instanceof HTMLElement)) return;
  const stamp = `${when.getUTCFullYear()}-${when.getUTCMonth()}-${when.getUTCDate()}-${when.getUTCHours()}-${when.getUTCMinutes()}`;
  if (stamp === cityStamp && row.childElementCount > 0) return;
  cityStamp = stamp;
  const picks = pickSunCities(when);
  row.replaceChildren();
  for (const pick of picks) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "day-night-strip__city";
    button.textContent = pick.label;
    button.addEventListener("click", () => {
      host?.flyTo(pick.city.lat, pick.city.lon, 0.72);
    });
    row.append(button);
  }
}

function startPlay(): void {
  if (frame) return;
  playStarted = performance.now();
  playOriginMs = shownInstant(state, new Date()).getTime();
  const step = (now: number): void => {
    if (state.phase !== "play") {
      frame = 0;
      return;
    }
    const elapsed = now - playStarted;
    const shown = new Date(playOriginMs + (elapsed / PLAY_DAY_MS) * 86400000);
    state = {
      phase: "play",
      minutes: utcMinutesOfDay(shown),
    };
    setSunClock(shown);
    paint();
    frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
}

function stopPlay(): void {
  if (!frame) return;
  cancelAnimationFrame(frame);
  frame = 0;
}

function liveTick(): void {
  if (state.phase !== "live") return;
  state = reduceDayNight(state, { type: "sync", now: new Date() });
  paint();
}

let liveTimer = 0;

export function bindDayNightHost(next: DayNightHost): void {
  host = next;
}

export function openDayNight(): void {
  registerExperience("daynight", closeDayNight);
  claimExperience("daynight");
  ensureRoot();
  apply({ type: "open", now: new Date() });
  setGoldenHour(true);
  window.dispatchEvent(
    new CustomEvent("roamingeye:day-night", { detail: { on: true } })
  );
  if (!liveTimer) {
    liveTimer = window.setInterval(liveTick, 1000);
  }
  host?.onOpen?.();
  const phone = window.matchMedia("(max-width: 540px)").matches;
  const view = terminatorView(new Date(), phone ? 3.15 : 2.05);
  host?.flyTo(view.lat, view.lon, view.distance);
}

export function closeDayNight(): void {
  apply({ type: "close" });
  setSunClock(null);
  setGoldenHour(false);
  window.dispatchEvent(
    new CustomEvent("roamingeye:day-night", { detail: { on: false } })
  );
  if (liveTimer) {
    window.clearInterval(liveTimer);
    liveTimer = 0;
  }
}

export function toggleDayNight(): void {
  if (isDayNightOpen(state)) closeDayNight();
  else openDayNight();
}

export function dayNightIsOpen(): boolean {
  return isDayNightOpen(state);
}

export function currentDayNightMinutes(): number {
  return state.phase === "off" ? utcMinutesOfDay(new Date()) : state.minutes;
}
