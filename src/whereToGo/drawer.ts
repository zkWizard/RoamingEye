/**
 * Where should I go drawer. Catalog, ranking, and this panel load on the
 * first open so the first globe script stays small.
 */

import type { Camera } from "three";
import { destinationById } from "./catalog";
import { rankPlaces } from "./filter";
import { renderWhereToGoDrawer } from "./markup";
import {
  clampMonth,
  currentMonth,
  isMoodId,
  MONTH_NAMES,
  moodLabel,
  type MoodId,
} from "./moods";
import { dismissComparePlaces } from "../ui/comparePlacesBridge";
import { claimExperience, registerExperience } from "../ui/experienceExclusive";
import { WhereToGoPins } from "./pins";

export interface WhereToGoHost {
  flyTo(lat: number, lon: number, distance: number): void;
  dismissWelcome(): void;
  announce(message: string): void;
  camera: Camera;
}

export interface WhereToGoOpenOptions {
  month?: number;
  mood?: MoodId;
}

export interface WhereToGoHandle {
  open(options?: WhereToGoOpenOptions): void;
  close(): void;
  toggle(): void;
  isOpen(): boolean;
}

const CITY_DISTANCE = 1.45;
const PIN_LIMIT = 12;

export function mountWhereToGoDrawer(host: WhereToGoHost): WhereToGoHandle {
  const root = document.createElement("div");
  root.className = "where-to-go";
  root.id = "where-to-go";
  root.hidden = true;
  document.body.append(root);

  const pins = new WhereToGoPins(document.body);
  const trigger =
    document.querySelector<HTMLButtonElement>("#where-to-go-link");
  let month = currentMonth();
  let mood: MoodId = "warm";

  const paint = (): void => {
    const places = rankPlaces(month, mood);
    root.innerHTML = renderWhereToGoDrawer({ month, mood, places });
    pins.show(
      places.slice(0, PIN_LIMIT).map((place) => ({
        id: place.destination.id,
        name: place.destination.city,
        lat: place.destination.lat,
        lon: place.destination.lon,
      })),
      host.camera
    );
    pins.onPick = (id) => flyTo(id);
  };

  const closeOthers = (): void => {
    const moreMenu = document.getElementById("more-menu");
    if (moreMenu) moreMenu.hidden = true;
    document
      .querySelector("#more-button")
      ?.setAttribute("aria-expanded", "false");
    const happening = document.getElementById("happening-now-drawer");
    if (happening) happening.hidden = true;
    const happeningDetail = document.getElementById("happening-now-detail");
    if (happeningDetail) happeningDetail.hidden = true;
    document
      .querySelector("#happening-now")
      ?.setAttribute("aria-expanded", "false");
    const places = document.getElementById("my-places");
    if (places) places.hidden = true;
    document
      .querySelector("#my-places-button")
      ?.setAttribute("aria-expanded", "false");
    dismissComparePlaces();
  };

  const close = (): void => {
    if (root.hidden) return;
    root.hidden = true;
    pins.hide();
    trigger?.setAttribute("aria-expanded", "false");
    trigger?.focus();
  };

  const open = (options?: WhereToGoOpenOptions): void => {
    if (options?.month) month = clampMonth(options.month);
    if (options?.mood) mood = options.mood;
    registerExperience("wheretogo", close);
    claimExperience("wheretogo");
    closeOthers();
    host.dismissWelcome();
    root.hidden = false;
    trigger?.setAttribute("aria-expanded", "true");
    paint();
    root.querySelector<HTMLButtonElement>("[data-close-finder]")?.focus();
    host.announce(
      `Where should I go, ${moodLabel(mood).toLowerCase()} in ${MONTH_NAMES[month - 1]}`
    );
  };

  const flyTo = (id: string): void => {
    const destination = destinationById(id);
    if (!destination) return;
    host.dismissWelcome();
    host.flyTo(destination.lat, destination.lon, CITY_DISTANCE);
    host.announce(`${destination.city}, ${destination.country}`);
  };

  root.addEventListener("click", (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (target.closest("[data-close-finder]")) {
      close();
      return;
    }
    const monthButton = target.closest<HTMLElement>("[data-month]");
    if (monthButton?.dataset.month) {
      month = clampMonth(Number(monthButton.dataset.month));
      paint();
      return;
    }
    const moodButton = target.closest<HTMLElement>("[data-mood]");
    if (moodButton?.dataset.mood && isMoodId(moodButton.dataset.mood)) {
      mood = moodButton.dataset.mood;
      paint();
      return;
    }
    const fly = target.closest<HTMLElement>("[data-fly]");
    if (fly?.dataset.fly) flyTo(fly.dataset.fly);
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
