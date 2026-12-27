/**
 * Where should I go drawer. Catalog, ranking, and this panel load on the
 * first open so the first globe script stays small.
 */

import type { Camera } from "three";
import { climateForMonth, destinationById } from "./catalog";
import { placeTitle } from "./copy";
import { pickPlaces } from "./filter";
import { renderWhereToGoDrawer, renderWhereToGoLanding } from "./markup";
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
import { clearWhereToGoPlace, placeWhereToGoFinder } from "./layout";
import { WhereToGoPins } from "./pins";
import "./finder.css";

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

interface LandedPlace {
  id: string;
  city: string;
  country: string;
  note: string;
  highC: number;
  lowC: number;
}

const CITY_DISTANCE = 1.45;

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
  let landed: LandedPlace | null = null;
  let placeFrame = 0;

  const setChrome = (mode: "list" | "landed" | "closed"): void => {
    document.body.classList.toggle("where-to-go-open", mode === "list");
    document.body.classList.toggle("where-to-go-landed", mode === "landed");
    root.classList.toggle("is-landed", mode === "landed");
  };

  const schedulePlace = (): void => {
    if (root.hidden) return;
    if (placeFrame) cancelAnimationFrame(placeFrame);
    placeFrame = requestAnimationFrame(() => {
      placeFrame = 0;
      placeWhereToGoFinder(root);
      revealActiveMonth();
    });
  };

  const revealActiveMonth = (): void => {
    root
      .querySelector<HTMLElement>('.where-to-go__month[aria-pressed="true"]')
      ?.scrollIntoView({ inline: "center", block: "nearest" });
  };

  const paintList = (): void => {
    landed = null;
    setChrome("list");
    const places = pickPlaces(month, mood);
    root.innerHTML = renderWhereToGoDrawer({ month, mood, places });
    pins.show(
      places.map((place) => ({
        id: place.destination.id,
        name: place.destination.city,
        lat: place.destination.lat,
        lon: place.destination.lon,
      })),
      host.camera
    );
    pins.onPick = (id) => flyTo(id);
    revealActiveMonth();
    schedulePlace();
  };

  const paintLanding = (): void => {
    if (!landed) return;
    setChrome("landed");
    root.innerHTML = renderWhereToGoLanding(landed);
    pins.hide();
    schedulePlace();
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

  const closeFinder = (restoreFocus: boolean): void => {
    if (root.hidden) return;
    root.hidden = true;
    landed = null;
    pins.hide();
    trigger?.setAttribute("aria-expanded", "false");
    setChrome("closed");
    clearWhereToGoPlace();
    if (!restoreFocus) return;
    const discover =
      document.querySelector<HTMLButtonElement>("#discover-open");
    discover?.focus();
  };

  const open = (options?: WhereToGoOpenOptions): void => {
    if (options?.month) month = clampMonth(options.month);
    if (options?.mood) mood = options.mood;
    registerExperience("wheretogo", () => closeFinder(false));
    claimExperience("wheretogo");
    closeOthers();
    host.dismissWelcome();
    root.hidden = false;
    trigger?.setAttribute("aria-expanded", "true");
    paintList();
    placeWhereToGoFinder(root);
    revealActiveMonth();
    root.querySelector<HTMLButtonElement>("[data-close-finder]")?.focus();
    host.announce(
      `Where should I go, ${moodLabel(mood).toLowerCase()} in ${MONTH_NAMES[month - 1]}`
    );
  };

  const flyTo = (id: string): void => {
    const destination = destinationById(id);
    if (!destination) return;
    const climate = climateForMonth(destination, month);
    host.dismissWelcome();
    host.flyTo(destination.lat, destination.lon, CITY_DISTANCE);
    host.announce(placeTitle(destination.city, destination.country));
    landed = {
      id: destination.id,
      city: destination.city,
      country: destination.country,
      note: climate.note,
      highC: climate.highC,
      lowC: climate.lowC,
    };
    paintLanding();
    placeWhereToGoFinder(root);
    root.querySelector<HTMLButtonElement>("[data-back-finder]")?.focus();
  };

  root.addEventListener("click", (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (target.closest("[data-close-finder]")) {
      closeFinder(true);
      return;
    }
    if (target.closest("[data-back-finder]")) {
      const flownId = landed?.id;
      paintList();
      placeWhereToGoFinder(root);
      if (flownId) {
        root
          .querySelector<HTMLButtonElement>(`[data-fly="${flownId}"]`)
          ?.focus();
      }
      return;
    }
    const monthButton = target.closest<HTMLElement>("[data-month]");
    if (monthButton?.dataset.month) {
      month = clampMonth(Number(monthButton.dataset.month));
      paintList();
      root.querySelector<HTMLButtonElement>(`[data-month="${month}"]`)?.focus();
      return;
    }
    const moodButton = target.closest<HTMLElement>("[data-mood]");
    if (moodButton?.dataset.mood && isMoodId(moodButton.dataset.mood)) {
      mood = moodButton.dataset.mood;
      paintList();
      root.querySelector<HTMLButtonElement>(`[data-mood="${mood}"]`)?.focus();
      return;
    }
    const fly = target.closest<HTMLElement>("[data-fly]");
    if (fly?.dataset.fly) flyTo(fly.dataset.fly);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || root.hidden) return;
    closeFinder(true);
  });

  window.addEventListener("resize", schedulePlace);

  return {
    open,
    close() {
      closeFinder(true);
    },
    toggle() {
      if (root.hidden) open();
      else closeFinder(true);
    },
    isOpen() {
      return !root.hidden;
    },
  };
}
