import { record, track } from "../analytics";
import {
  clearLinkedHash,
  flashShareLabel,
  shareOrCopy,
  tourShareUrl,
  writeLinkedHash,
} from "../lib/shareLink";
import type { LayerId } from "../lib/timeline";
import { decodeViewState } from "../lib/viewState";
import { claimExperience, registerExperience } from "../ui/experienceExclusive";
import {
  GUIDED_TOURS,
  guidedTourById,
  stopProgressLabel,
  type GuidedTour,
  type TourStop,
} from "./catalog";
import { TourPath } from "./path";
import {
  AUTO_PLAY_HOLD_MS,
  autoPlayTick,
  closeTourSession,
  closedTourSession,
  nextStop,
  openTourPicker,
  pauseAutoPlay,
  prevStop,
  startTour,
  toggleAutoPlay,
  type TourSession,
} from "./state";

export interface TourGaze {
  pitch: number;
  heading: number;
}

/** App hooks the lazy tours chunk needs. Kept small so main.ts stays lean. */
export interface TourHost {
  attach: (object: object) => void;
  flyTo: (lat: number, lon: number, distance: number, gaze: TourGaze) => void;
  whenFlightDone: () => Promise<void>;
  showPhoto: () => void;
  showLayer: (id: LayerId) => void;
  pressOverlay: (id: string) => void;
  dismissChrome: () => void;
  announce: (message: string) => void;
  /** Remember the layer that was up before the trip started. */
  rememberView?: () => void;
  /** Close puts the newest month, and the earlier layer, back. */
  onClose?: () => void;
}

let hostRef: TourHost | undefined;
let session: TourSession = closedTourSession();
let path: TourPath | undefined;
let picker: HTMLElement | undefined;
let bar: HTMLElement | undefined;
let holdTimer = 0;
let flightToken = 0;
let keysBound = false;
let completedTourId: string | null = null;

/**
 * Load point for the Tours button. Catalog, picker, bar, and path stay
 * out of the first script until someone asks for a trip.
 */
export async function openTours(host: TourHost): Promise<void> {
  hostRef = host;
  registerExperience("tours", closeTours);
  claimExperience("tours");
  path ??= new TourPath();
  if (!path.object.parent) host.attach(path.object);
  ensureUi();
  const linked = decodeViewState(location.hash).tour;
  if (
    linked &&
    guidedTourById(linked) &&
    !(session.view === "tour" && session.tourId === linked)
  ) {
    beginTour(linked);
    return;
  }
  session = openTourPicker(session);
  paint();
  host.announce("Guided tours");
}

function ensureUi(): void {
  if (!picker) picker = buildPicker();
  if (!bar) bar = buildBar();
  if (!keysBound) {
    keysBound = true;
    window.addEventListener("keydown", onKey, true);
    window.addEventListener(
      "pointerdown",
      (event) => {
        if (session.view !== "tour" || !session.autoPlay) return;
        const target = event.target;
        if (target instanceof Element && target.closest("#globe")) {
          session = pauseAutoPlay(session);
          clearHold();
          paint();
        }
      },
      { capture: true }
    );
  }
}

function buildPicker(): HTMLElement {
  const root = document.createElement("div");
  root.id = "guided-tours";
  root.className = "guided-tours";
  root.hidden = true;
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-labelledby", "guided-tours-title");

  const panel = document.createElement("div");
  panel.className = "guided-tours__panel";

  const head = document.createElement("div");
  head.className = "guided-tours__head";
  const titles = document.createElement("div");
  const title = document.createElement("h2");
  title.id = "guided-tours-title";
  title.className = "guided-tours__title";
  title.textContent = "Guided tours";
  const lead = document.createElement("p");
  lead.className = "guided-tours__lead";
  lead.textContent = "Pick a trip and the globe will fly from stop to stop.";
  titles.append(title, lead);
  const close = document.createElement("button");
  close.type = "button";
  close.className = "guided-tours__close";
  close.textContent = "Close";
  close.addEventListener("click", () => closeAll());
  head.append(titles, close);

  const list = document.createElement("div");
  list.className = "guided-tours__list";
  for (const tour of GUIDED_TOURS) {
    list.append(tourCard(tour));
  }

  panel.append(head, list);
  root.append(panel);
  root.addEventListener("click", (event) => {
    if (event.target === root) closeAll();
  });
  document.body.append(root);
  return root;
}

function tourCard(tour: GuidedTour): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "guided-tours__card";
  button.dataset.tour = tour.id;
  const badge = document.createElement("span");
  badge.className = "guided-tours__badge";
  badge.textContent = tour.badge;
  badge.style.setProperty("--tour-accent", tour.accent);
  const name = document.createElement("span");
  name.className = "guided-tours__name";
  name.textContent = tour.title;
  const sub = document.createElement("span");
  sub.className = "guided-tours__sub";
  sub.textContent = tour.subtitle;
  const count = document.createElement("span");
  count.className = "guided-tours__count";
  count.textContent = `${tour.stops.length} stops`;
  button.append(badge, name, sub, count);
  button.addEventListener("click", () => {
    beginTour(tour.id);
  });
  return button;
}

function buildBar(): HTMLElement {
  const root = document.createElement("aside");
  root.id = "tour-bar";
  root.className = "tour-bar";
  root.hidden = true;
  root.setAttribute("role", "region");
  root.setAttribute("aria-label", "Active guided tour");

  const top = document.createElement("div");
  top.className = "tour-bar__top";
  const title = document.createElement("p");
  title.className = "tour-bar__title";
  title.dataset.role = "title";
  const progress = document.createElement("p");
  progress.className = "tour-bar__progress";
  progress.dataset.role = "progress";
  progress.setAttribute("aria-live", "polite");
  top.append(title, progress);

  const story = document.createElement("p");
  story.className = "tour-bar__story";
  story.dataset.role = "story";

  const actions = document.createElement("div");
  actions.className = "tour-bar__actions";
  const nav = document.createElement("div");
  nav.className = "tour-bar__nav";
  nav.append(
    barButton("Previous", "prev", () => step(-1)),
    barButton("Next", "next", () => step(1)),
    barButton("Auto play", "auto", () => togglePlay()),
    barButton("Close", "close", () => closeAll())
  );
  const end = document.createElement("div");
  end.className = "tour-bar__end";
  end.append(
    barButton("Share this tour", "share", () => {
      void shareTour();
    }),
    barButton("Save postcard", "postcard", () => savePostcard()),
    barButton("Next tour", "next-tour", () => startNextTour())
  );
  actions.append(nav, end);

  root.append(top, story, actions);
  for (const role of ["share", "postcard", "next-tour"] as const) {
    const button = root.querySelector<HTMLButtonElement>(
      `[data-role='${role}']`
    );
    if (button) button.hidden = true;
  }
  document.body.append(root);
  return root;
}

function barButton(
  label: string,
  role: string,
  onClick: () => void
): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "tour-bar__button";
  button.dataset.role = role;
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

function beginTour(tourId: string): void {
  const tour = guidedTourById(tourId);
  if (!tour) return;
  hostRef?.dismissChrome();
  hostRef?.rememberView?.();
  session = startTour(session, tour.id, tour.stops.length);
  completedTourId = null;
  writeLinkedHash({ tour: tour.id }, ["wonder"]);
  track("tour_start", { tour: tour.id });
  record("tour");
  path?.show(tour.stops, tour.accent);
  paint();
  void flyCurrent();
}

function step(dir: 1 | -1): void {
  if (session.view !== "tour") return;
  clearHold();
  session = dir === 1 ? nextStop(session) : prevStop(session);
  session = pauseAutoPlay(session);
  paint();
  void flyCurrent();
}

function togglePlay(): void {
  if (session.view !== "tour") return;
  session = toggleAutoPlay(session);
  paint();
  if (session.autoPlay) scheduleHold();
  else clearHold();
}

function closeAll(): void {
  const wasTour = session.view === "tour";
  clearHold();
  flightToken += 1;
  session = closeTourSession();
  completedTourId = null;
  path?.hide();
  paint();
  clearLinkedHash(["tour"]);
  if (wasTour) hostRef?.onClose?.();
}

export function closeTours(): void {
  if (session.view === "closed") return;
  closeAll();
}

function currentTour(): GuidedTour | undefined {
  return session.tourId ? guidedTourById(session.tourId) : undefined;
}

function currentStop(): TourStop | undefined {
  const tour = currentTour();
  return tour?.stops[session.stopIndex];
}

async function flyCurrent(): Promise<void> {
  const host = hostRef;
  const stop = currentStop();
  if (!host || !stop) return;
  const token = ++flightToken;
  applyHint(stop, host);
  host.flyTo(stop.lat, stop.lon, stop.distance, {
    pitch: stop.pitch,
    heading: stop.heading,
  });
  const tour = currentTour();
  if (tour) host.announce(stopProgressLabel(tour, session.stopIndex));
  await host.whenFlightDone();
  if (token !== flightToken) return;
  if (session.autoPlay) scheduleHold();
  markTourComplete();
}

function applyHint(stop: TourStop, host: TourHost): void {
  if (stop.layer === "photo" || stop.layer === undefined) host.showPhoto();
  else host.showLayer(stop.layer);
  for (const id of stop.overlays ?? []) host.pressOverlay(id);
}

function scheduleHold(): void {
  clearHold();
  if (!session.autoPlay || session.view !== "tour") return;
  holdTimer = window.setTimeout(() => {
    session = autoPlayTick(session);
    paint();
    markTourComplete();
    if (session.autoPlay) void flyCurrent();
  }, AUTO_PLAY_HOLD_MS);
}

function clearHold(): void {
  if (holdTimer) {
    window.clearTimeout(holdTimer);
    holdTimer = 0;
  }
}

function paint(): void {
  if (picker) picker.hidden = session.view !== "picker";
  if (!bar) return;
  const tour = currentTour();
  const stop = currentStop();
  const active = session.view === "tour" && tour && stop;
  bar.hidden = !active;
  document.body.classList.toggle("guided-tour-open", Boolean(active));
  document.body.classList.toggle(
    "guided-tours-picker",
    session.view === "picker"
  );
  if (!active || !tour || !stop) return;
  const title = bar.querySelector("[data-role='title']");
  const progress = bar.querySelector("[data-role='progress']");
  const story = bar.querySelector("[data-role='story']");
  const auto = bar.querySelector<HTMLButtonElement>("[data-role='auto']");
  if (title) title.textContent = tour.title;
  if (progress) {
    progress.textContent = stopProgressLabel(tour, session.stopIndex);
  }
  if (story) story.textContent = stop.story;
  const onLast = session.stopIndex >= session.stopCount - 1;
  const done = session.ended || onLast;
  if (auto) {
    auto.textContent = session.autoPlay
      ? "Pause"
      : done
        ? "Play again"
        : "Auto play";
    auto.setAttribute("aria-pressed", session.autoPlay ? "true" : "false");
  }
  for (const role of ["share", "postcard", "next-tour"] as const) {
    const button = bar.querySelector<HTMLButtonElement>(
      `[data-role='${role}']`
    );
    if (button) button.hidden = !done;
  }
}

function markTourComplete(): void {
  if (session.view !== "tour" || !session.tourId) return;
  const onLast = session.stopIndex >= session.stopCount - 1;
  if (!session.ended && !onLast) return;
  if (completedTourId === session.tourId) return;
  completedTourId = session.tourId;
  track("tour_complete", { tour: session.tourId });
}

async function shareTour(): Promise<void> {
  const tour = currentTour();
  if (!tour) return;
  const url = tourShareUrl(tour.id);
  // A laptop copies the link. The phone share sheet can dim the page.
  const useSheet = window.matchMedia(
    "(max-width: 540px), (pointer: coarse)"
  ).matches;
  let result: Awaited<ReturnType<typeof shareOrCopy>>;
  if (useSheet) {
    result = await shareOrCopy(url, tour.title);
  } else {
    try {
      await navigator.clipboard.writeText(url);
      result = "copied";
    } catch {
      window.prompt("Copy this link:", url);
      result = "copied";
    }
  }
  if (result === "cancelled") return;
  const button = bar?.querySelector<HTMLElement>("[data-role='share']");
  if (button) flashShareLabel(button, "Share this tour", result);
  record("share");
  hostRef?.announce(result === "copied" ? "Link copied" : "Shared");
}

function savePostcard(): void {
  document.querySelector<HTMLButtonElement>("#postcard-link")?.click();
}

function startNextTour(): void {
  const current = session.tourId;
  const index = GUIDED_TOURS.findIndex((tour) => tour.id === current);
  const next = GUIDED_TOURS[(index + 1) % GUIDED_TOURS.length];
  if (next) beginTour(next.id);
}

function onKey(event: KeyboardEvent): void {
  if (event.key !== "Escape") return;
  if (session.view === "closed") return;
  if (document.querySelector(".postcard.is-open")) return;
  event.preventDefault();
  closeAll();
}
