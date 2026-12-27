import { pickSunCities, terminatorView } from "../lib/citySunlight";
import {
  CITY_FLY_DISTANCE,
  DAY_NIGHT_LEAD,
  INITIAL_DAY_NIGHT,
  OPEN_DISTANCE_DESK,
  OPEN_DISTANCE_PHONE,
  dateFromLocalMinutes,
  formatLocalClock,
  formatSliderLocalClock,
  formatTimeOffset,
  formatUtcClock,
  isDayNightOpen,
  localMinutesOfDay,
  playButtonLabel,
  reduceDayNight,
  shownInstant,
  utcMinutesOfDay,
  type DayNightState,
} from "../lib/dayNightState";
import { setGoldenHour, setSunClock, sunClockNow } from "../lib/sunClock";
import { claimExperience, registerExperience } from "./experienceExclusive";

/**
 * Compact Day and Night strip. Loaded only after the one-tap control or a
 * matching search, so the first script stays small.
 */

export interface DayNightView {
  lat: number;
  lon: number;
  distance: number;
}

export interface DayNightHost {
  flyTo: (
    lat: number,
    lon: number,
    distance: number,
    onDone?: () => void
  ) => void;
  onOpen?: () => void;
  readView?: () => DayNightView;
  pictureIsPhoto?: () => boolean;
  showPhoto?: () => void;
  restorePicture?: () => void;
  /** Phone chrome can grow when the photo comes on. Seat the globe again. */
  settleChrome?: () => void;
}

const PLAY_DAY_MS = 24000;

let host: DayNightHost | null = null;
let root: HTMLElement | null = null;
let state: DayNightState = INITIAL_DAY_NIGHT;
let playStarted = 0;
let playOriginMs = 0;
let frame = 0;
let cityStamp = "";
let savedView: DayNightView | null = null;
let borrowedPhoto = false;
/** Play can cross midnight. Keep that instant so the clocks do not jump back. */
let heldInstant: Date | null = null;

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
      <div class="day-night-strip__intro">
        <p class="day-night-strip__title">Day and night</p>
        <p class="day-night-strip__lead">${DAY_NIGHT_LEAD}</p>
      </div>
      <button type="button" class="day-night-strip__close" aria-label="Close day and night">Close</button>
    </div>
    <p class="day-night-strip__clocks">
      <span class="day-night-strip__local"></span>
      <span class="day-night-strip__utc"></span>
      <span class="day-night-strip__offset"></span>
    </p>
    <label class="day-night-strip__slide">
      <span class="day-night-strip__hint">Drag to watch sunlight move around Earth</span>
      <input class="day-night-strip__range" type="range" min="0" max="1439" step="1" aria-label="Time of day, your time" />
      <span class="day-night-strip__marks" aria-hidden="true">
        <span>Midnight</span>
        <span>Noon</span>
        <span>Midnight</span>
      </span>
    </label>
    <div class="day-night-strip__actions">
      <button type="button" class="day-night-strip__play">Play the day</button>
      <button type="button" class="day-night-strip__now">Back to now</button>
    </div>
    <div class="day-night-strip__cities" role="group" aria-label="Cities in this light"></div>
  `;
  document.body.append(strip);

  strip
    .querySelector(".day-night-strip__close")
    ?.addEventListener("click", () => {
      closeDayNight(true);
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
    heldInstant = dateFromLocalMinutes(shownNow(), Number(range.value));
    apply({ type: "slide", minutes: utcMinutesOfDay(heldInstant) });
  });
  root = strip;
  return strip;
}

function shownNow(): Date {
  if (heldInstant && (state.phase === "play" || state.phase === "scrub")) {
    return heldInstant;
  }
  return shownInstant(state, new Date());
}

function apply(event: Parameters<typeof reduceDayNight>[1]): void {
  if (
    event.type !== "pause" &&
    event.type !== "play" &&
    event.type !== "slide"
  ) {
    heldInstant = null;
  }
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
  if (heldInstant && (state.phase === "play" || state.phase === "scrub")) {
    setSunClock(heldInstant);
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
  const shown =
    state.phase === "play" || (state.phase === "scrub" && heldInstant)
      ? (heldInstant ?? sunClockNow())
      : shownInstant(state, now);
  const utc = strip.querySelector(".day-night-strip__utc");
  const local = strip.querySelector(".day-night-strip__local");
  const offset = strip.querySelector(".day-night-strip__offset");
  const play = strip.querySelector(".day-night-strip__play");
  const range = strip.querySelector(".day-night-strip__range");
  const hint = strip.querySelector(".day-night-strip__hint");
  if (local) local.textContent = formatLocalClock(shown);
  if (utc) utc.textContent = formatUtcClock(shown);
  if (offset) offset.textContent = formatTimeOffset(now, shown);
  if (play) play.textContent = playButtonLabel(state);
  if (range instanceof HTMLInputElement) {
    const localMinutes = localMinutesOfDay(shown);
    range.value = String(Math.round(localMinutes) % 1440);
    range.setAttribute("aria-valuetext", formatSliderLocalClock(localMinutes));
  }
  if (hint) {
    hint.textContent =
      state.phase === "play"
        ? "Sunlight is moving around Earth"
        : "Drag to watch sunlight move around Earth";
  }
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
      host?.flyTo(pick.city.lat, pick.city.lon, CITY_FLY_DISTANCE, seatGlobe);
    });
    row.append(button);
  }
}

function startPlay(): void {
  if (frame) return;
  playStarted = performance.now();
  playOriginMs = (heldInstant ?? shownInstant(state, new Date())).getTime();
  const step = (now: number): void => {
    if (state.phase !== "play") {
      frame = 0;
      return;
    }
    const elapsed = now - playStarted;
    const shown = new Date(playOriginMs + (elapsed / PLAY_DAY_MS) * 86400000);
    heldInstant = shown;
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

function releaseBorrowedPicture(): void {
  if (!borrowedPhoto) return;
  borrowedPhoto = false;
  host?.restorePicture?.();
}

function seatGlobe(): void {
  host?.settleChrome?.();
  requestAnimationFrame(() => host?.settleChrome?.());
}

export function bindDayNightHost(next: DayNightHost): void {
  host = next;
}

export function openDayNight(): void {
  registerExperience("daynight", () => {
    closeDayNight(false);
  });
  claimExperience("daynight");
  ensureRoot();
  savedView = host?.readView?.() ?? null;
  borrowedPhoto = host?.pictureIsPhoto?.() !== true;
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
  const view = terminatorView(
    new Date(),
    phone ? OPEN_DISTANCE_PHONE : OPEN_DISTANCE_DESK
  );
  host?.flyTo(view.lat, view.lon, view.distance, seatGlobe);
  if (borrowedPhoto) host?.showPhoto?.();
  seatGlobe();
}

export function closeDayNight(restoreCamera = false): void {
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
  const back = restoreCamera ? savedView : null;
  savedView = null;
  const finish = (): void => {
    releaseBorrowedPicture();
    seatGlobe();
  };
  if (back) host?.flyTo(back.lat, back.lon, back.distance, finish);
  else finish();
}

export function toggleDayNight(): void {
  if (isDayNightOpen(state)) closeDayNight(true);
  else openDayNight();
}

export function dayNightIsOpen(): boolean {
  return isDayNightOpen(state);
}

export function currentDayNightMinutes(): number {
  return state.phase === "off" ? utcMinutesOfDay(new Date()) : state.minutes;
}
