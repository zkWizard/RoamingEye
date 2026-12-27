/**
 * World clocks panel. Loads with the city catalog on first open so the
 * first globe script stays small.
 */

import { citiesMatching, cityById } from "./catalog";
import {
  dayOffsetLabel,
  dayPeriod,
  formatClockFace,
  formatHourLabel,
  instantAtViewerHour,
  viewerTimeZone,
  zonedParts,
} from "./clock";
import { COPIED_INVITE } from "./copy";
import { formatInviteTimes } from "./invite";
import { dismissComparePlaces } from "../ui/comparePlacesBridge";
import { claimExperience, registerExperience } from "../ui/experienceExclusive";
import { renderClocksPanel, type ClockRowView } from "./markup";
import { meetingHint, meetingLabel, meetingTone } from "./meeting";
import {
  addCity,
  addCityByName,
  CLOCKS_STORAGE_KEY,
  localClockCity,
  removeCity,
  restoreCities,
  serializeCityIds,
  type ClockCity,
} from "./state";

export interface WorldClocksHost {
  flyTo(lat: number, lon: number): void;
  dismissWelcome(): void;
  announce(message: string): void;
}

export interface WorldClocksHandle {
  open(cityName?: string): void;
  close(): void;
  toggle(): void;
  isOpen(): boolean;
}

function readStored(): string | null {
  try {
    return localStorage.getItem(CLOCKS_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStored(list: readonly ClockCity[]): void {
  try {
    localStorage.setItem(CLOCKS_STORAGE_KEY, serializeCityIds(list));
  } catch {
    /* private mode: the list lasts for this visit only */
  }
}

function closeOtherDrawers(): void {
  dismissComparePlaces();
  const places = document.getElementById("my-places");
  if (places) places.hidden = true;
  document
    .querySelector("#my-places-button")
    ?.setAttribute("aria-expanded", "false");
  const pulse = document.getElementById("happening-now-drawer");
  if (pulse) pulse.hidden = true;
  const pulseDetail = document.getElementById("happening-now-detail");
  if (pulseDetail) pulseDetail.hidden = true;
  document
    .querySelector("#happening-now")
    ?.setAttribute("aria-expanded", "false");
}

export function mountWorldClocksPanel(
  host: WorldClocksHost
): WorldClocksHandle {
  const root = document.createElement("div");
  root.className = "world-clocks";
  root.id = "world-clocks";
  root.hidden = true;
  document.body.append(root);

  const trigger =
    document.querySelector<HTMLButtonElement>("#world-clocks-link");
  const viewerZone = viewerTimeZone();
  const local = localClockCity(viewerZone);
  let cities = restoreCities(readStored(), local);
  let pickerOpen = false;
  let pickerQuery = "";
  let previewHour: number | null = null;
  let copied = false;
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;
  let tickTimer: ReturnType<typeof setInterval> | undefined;

  const instantNow = (): Date => {
    if (previewHour === null) return new Date();
    return instantAtViewerHour(previewHour, new Date(), viewerZone);
  };

  const rowsFor = (instant: Date): ClockRowView[] =>
    cities.map((city) => {
      const parts = zonedParts(instant, city.timeZone);
      return {
        city,
        clock: formatClockFace(instant, city.timeZone),
        period: dayPeriod(parts.hour),
        day: dayOffsetLabel(instant, city.timeZone, viewerZone),
      };
    });

  const modelNow = () => {
    const instant = instantNow();
    const rows = rowsFor(instant);
    const hours = rows.map(
      (row) => zonedParts(instant, row.city.timeZone).hour
    );
    const tone = meetingTone(hours);
    const sliderHour = previewHour ?? zonedParts(new Date(), viewerZone).hour;
    const whenLabel =
      previewHour === null
        ? "Right now"
        : `${formatHourLabel(previewHour)} your time`;
    const taken = new Set(cities.map((city) => city.id));
    return {
      instant,
      rows,
      tone,
      sliderHour,
      whenLabel,
      pickerCities: citiesMatching(pickerQuery).filter(
        (city) => !taken.has(city.id)
      ),
    };
  };

  const paintTimes = (): void => {
    const { rows, tone, sliderHour, whenLabel } = modelNow();
    const list = root.querySelectorAll<HTMLElement>(".world-clocks__row");
    rows.forEach((row, index) => {
      const el = list[index];
      if (!el) return;
      const time = el.querySelector(".world-clocks__time");
      const period = el.querySelector(".world-clocks__period");
      const day = el.querySelector(".world-clocks__day");
      if (time) time.textContent = row.clock;
      if (period) period.textContent = row.period;
      if (day) day.textContent = row.day;
    });
    const when = root.querySelector(".world-clocks__when");
    if (when) {
      when.textContent =
        previewHour === null
          ? "Showing the time right now"
          : `Previewing ${whenLabel}`;
    }
    const toneEl = root.querySelector<HTMLElement>("[data-meeting-tone]");
    if (toneEl) {
      toneEl.className = `world-clocks__tone world-clocks__tone--${tone}`;
      toneEl.textContent = meetingLabel(tone);
    }
    const hint = root.querySelector(".world-clocks__hint");
    if (hint) hint.textContent = meetingHint(tone);
    const slider = root.querySelector<HTMLInputElement>("[data-hour-slider]");
    if (slider && document.activeElement !== slider) {
      slider.value = String(sliderHour);
    }
  };

  const paint = (): void => {
    const { rows, tone, sliderHour, whenLabel, pickerCities } = modelNow();
    root.innerHTML = renderClocksPanel({
      rows,
      pickerOpen,
      pickerQuery,
      pickerCities,
      previewHour,
      sliderHour,
      meetingTone: tone,
      meetingLabel: meetingLabel(tone),
      meetingHint: meetingHint(tone),
      whenLabel,
      copied,
    });
    if (pickerOpen) {
      const input = root.querySelector<HTMLInputElement>("[data-picker-query]");
      if (input) {
        input.focus();
        const end = input.value.length;
        input.setSelectionRange(end, end);
      }
    }
  };

  const persist = (): void => {
    writeStored(cities);
  };

  const close = (): void => {
    if (root.hidden) return;
    root.hidden = true;
    pickerOpen = false;
    trigger?.setAttribute("aria-expanded", "false");
    trigger?.focus();
    if (tickTimer) {
      clearInterval(tickTimer);
      tickTimer = undefined;
    }
  };

  const open = (cityName?: string): void => {
    host.dismissWelcome();
    registerExperience("clocks", close);
    claimExperience("clocks");
    closeOtherDrawers();
    if (cityName) cities = addCityByName(cities, cityName);
    persist();
    root.hidden = false;
    trigger?.setAttribute("aria-expanded", "true");
    paint();
    root.querySelector<HTMLButtonElement>("[data-close-clocks]")?.focus();
    if (!tickTimer) {
      tickTimer = setInterval(() => {
        if (!root.hidden && previewHour === null) paintTimes();
      }, 15_000);
    }
  };

  const copyInvite = async (): Promise<void> => {
    const instant = instantNow();
    const rows = rowsFor(instant);
    const hours = rows.map(
      (row) => zonedParts(instant, row.city.timeZone).hour
    );
    const tone = meetingLabel(meetingTone(hours));
    const whenLabel =
      previewHour === null
        ? "Right now"
        : `${formatHourLabel(previewHour)} your time`;
    const text = formatInviteTimes(
      rows.map((row) => ({
        name: row.city.name,
        clock: row.clock,
        day: row.day,
      })),
      whenLabel,
      tone
    );
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
      paint();
      host.announce(COPIED_INVITE);
      clearTimeout(copiedTimer);
      copiedTimer = setTimeout(() => {
        copied = false;
        if (!root.hidden) paint();
      }, 1400);
    } catch {
      window.prompt("Copy these times:", text);
    }
  };

  root.addEventListener("click", (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (target.closest("[data-close-clocks]")) {
      close();
      return;
    }
    if (target.closest("[data-open-picker]")) {
      pickerOpen = true;
      pickerQuery = "";
      paint();
      return;
    }
    const add = target.closest<HTMLElement>("[data-add]");
    if (add?.dataset.add) {
      const city = cityById(add.dataset.add);
      if (city) {
        cities = addCity(cities, city);
        persist();
        pickerQuery = "";
        paint();
      }
      return;
    }
    const remove = target.closest<HTMLElement>("[data-remove]");
    if (remove?.dataset.remove) {
      cities = removeCity(cities, remove.dataset.remove);
      persist();
      paint();
      return;
    }
    const fly = target.closest<HTMLElement>("[data-fly]");
    if (fly?.dataset.fly) {
      const city = cities.find((row) => row.id === fly.dataset.fly);
      if (city && !(city.local && city.lat === 0 && city.lon === 0)) {
        host.dismissWelcome();
        host.flyTo(city.lat, city.lon);
        host.announce(`Flying to ${city.local ? "your area" : city.name}`);
      }
      return;
    }
    if (target.closest("[data-reset-now]")) {
      previewHour = null;
      paint();
      return;
    }
    if (target.closest("[data-copy-invite]")) {
      void copyInvite();
    }
  });

  root.addEventListener("input", (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (target.matches("[data-picker-query]")) {
      pickerQuery = (target as HTMLInputElement).value;
      paint();
      return;
    }
    if (target.matches("[data-hour-slider]")) {
      previewHour = Number((target as HTMLInputElement).value);
      paintTimes();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || root.hidden) return;
    close();
  });

  return {
    open,
    close,
    toggle() {
      if (root.hidden) open();
      else close();
    },
    isOpen() {
      return !root.hidden;
    },
  };
}
