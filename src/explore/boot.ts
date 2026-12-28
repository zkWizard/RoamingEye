/**
 * Explore row and the idle spin. Loaded after the first picture so the
 * entry script stays the same size. Storms and fires reuse the loaders
 * the map already has. Sunrise is local math. The station stays off
 * this row: asking for it would fetch a satellite group on every visit.
 */

import { record, track } from "../analytics";
import { flashShareLabel, shareOrCopy } from "../lib/shareLink";
import { classificationLabel, cyclonesDataUrl } from "../live/cyclones/parse";
import type { CycloneStorm } from "../live/cyclones/types";
import { LOOK_HINT } from "./copy";
import {
  fireDistance,
  stormDistance,
  sunriseDistance,
  type LonLat,
} from "./frame";
import {
  buildHighlights,
  type Highlight,
  type HighlightInput,
} from "./highlights";
import {
  bootHoldsIdleSpin,
  idleSpinRadians,
  turnCamera,
  type TurnableCamera,
  type TurnableControls,
} from "./idleSpin";
import { landFireAim, leadStorm, pickFire } from "./pick";
import { sunriseAim } from "./sunrise";
import {
  EXPLORE_HIDE_KEY,
  LOOK_HINT_KEY,
  exploreRowWanted,
  lookHintWanted,
} from "./store";

export interface ExploreHost {
  camera: TurnableCamera;
  controls: TurnableControls;
  reduceMotion: boolean;
  /** A flight, a throw, a tilt, or a story already owns the camera. */
  busy(): boolean;
  /** The welcome card is up, so the story still has the picture. */
  welcomeOpen(): boolean;
  showOverlay(id: string): void;
  /** `plainEarth` false leaves the shaded map, so the day/night line stays. */
  open(
    lat: number,
    lon: number,
    distance: number,
    plainEarth: boolean,
    keepClouds: boolean
  ): void;
}

interface Namer {
  (lat: number, lon: number): { place: string; onLand: boolean };
}

function readKey(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeKey(key: string): void {
  try {
    localStorage.setItem(key, "done");
  } catch {
    /* private mode: the row returns next visit */
  }
}

async function loadNamer(): Promise<Namer> {
  try {
    const [{ loadCountryIndex }, { placeOver }] = await Promise.all([
      import("../lib/countryIndex"),
      import("../ask/place"),
    ]);
    const index = await loadCountryIndex();
    return (lat, lon) => ({
      place: placeOver(lat, lon, (la, lo) => index.lookup(la, lo)),
      onLand: index.lookup(lat, lon) !== null,
    });
  } catch (err) {
    console.warn("RoamingEye: explore places failed", err);
    const { oceanAt } = await import("../ask/ocean");
    return (lat, lon) => ({ place: oceanAt(lat, lon), onLand: false });
  }
}

function stormPoints(storm: CycloneStorm): LonLat[] {
  const points: LonLat[] = [];
  for (const pair of storm.track?.coordinates ?? []) {
    points.push({ lon: pair[0], lat: pair[1] });
  }
  for (const ring of storm.cone?.coordinates ?? []) {
    for (const pair of ring) points.push({ lon: pair[0], lat: pair[1] });
  }
  return points;
}

async function loadStorm(nameAt: Namer): Promise<HighlightInput["storm"]> {
  const { loadCycloneBundle } = await import("../live/cyclones/fallback");
  const bundle = await loadCycloneBundle(cyclonesDataUrl());
  const storm = leadStorm(bundle.storms);
  if (!storm) return null;
  const named = nameAt(storm.lat, storm.lon);
  return {
    ...named,
    lat: storm.lat,
    lon: storm.lon,
    name: storm.name,
    kind: classificationLabel(storm.classification),
    distance: stormDistance(storm.lat, storm.lon, stormPoints(storm)),
  };
}

async function loadFire(nameAt: Namer): Promise<HighlightInput["fire"]> {
  const { loadActiveFires } = await import("../live/fires/load");
  const loaded = await loadActiveFires();
  const pick = pickFire(loaded.detections, loaded.perimeters);
  if (!pick) return null;
  const aimed = landFireAim(
    pick,
    loaded.detections,
    (lat, lon) => nameAt(lat, lon).onLand
  );
  if (!aimed) return null;
  const named = nameAt(aimed.lat, aimed.lon);
  return {
    ...named,
    lat: aimed.lat,
    lon: aimed.lon,
    name: aimed.name,
    distance: fireDistance(aimed.count > 0 ? 12 : 8),
  };
}

function mountRow(
  host: ExploreHost,
  onTouch: () => void
): {
  setHighlights(chips: readonly Highlight[]): void;
  setLine(text: string, live: boolean): void;
  retireHint(): void;
  holding(): boolean;
} {
  const root = document.createElement("section");
  root.id = "explore";
  root.className = "explore";
  root.setAttribute("aria-label", "Explore");
  root.hidden = true;

  const row = document.createElement("div");
  row.className = "explore__row";

  const label = document.createElement("p");
  label.className = "explore__label";
  label.textContent = "Explore";

  const chips = document.createElement("div");
  chips.className = "explore__chips";
  chips.setAttribute("role", "group");
  chips.setAttribute("aria-label", "Highlights");

  const hide = document.createElement("button");
  hide.type = "button";
  hide.className = "explore__hide";
  hide.textContent = "Hide";
  hide.setAttribute("aria-label", "Hide highlights");

  const line = document.createElement("p");
  line.className = "explore__line";
  line.setAttribute("aria-live", "polite");
  line.hidden = true;

  const next = document.createElement("div");
  next.className = "explore__next";
  next.hidden = true;
  const overTime = document.createElement("button");
  overTime.type = "button";
  overTime.className = "explore__follow";
  overTime.textContent = "See it over time";
  const shareSpot = document.createElement("button");
  shareSpot.type = "button";
  shareSpot.className = "explore__follow";
  shareSpot.textContent = "Share this spot";
  next.append(overTime, shareSpot);

  row.append(label, chips, hide);
  root.append(row, line, next);
  document.getElementById("app")?.append(root);

  let hintOn = lookHintWanted(readKey(LOOK_HINT_KEY));
  // A tapped highlight keeps the place in frame. A grab of the Earth
  // lets the idle turn start again.
  let held = false;
  let hintTimer = 0;

  const retireHint = (): void => {
    window.clearTimeout(hintTimer);
    if (!hintOn) return;
    hintOn = false;
    writeKey(LOOK_HINT_KEY);
    if (line.dataset.kind === "hint") {
      line.hidden = true;
      line.textContent = "";
      delete line.dataset.kind;
    }
  };

  const setLine = (text: string, live: boolean): void => {
    line.dataset.kind = live ? "live" : "hint";
    line.textContent = text;
    line.hidden = text.length === 0;
    if (!live) next.hidden = true;
    window.clearTimeout(hintTimer);
    // On a phone the hint is a toast. It leaves on its own so it does
    // not sit on the globe. A desktop keeps the line until a touch.
    if (!live && text && window.matchMedia("(max-width: 540px)").matches) {
      hintTimer = window.setTimeout(retireHint, 12_000);
    }
  };

  overTime.addEventListener("click", () => {
    onTouch();
    const compare =
      document.querySelector<HTMLButtonElement>(".compare-button");
    if (compare && compare.getAttribute("aria-pressed") !== "true") {
      compare.click();
    }
  });
  shareSpot.addEventListener("click", () => {
    onTouch();
    void shareOrCopy(location.href, "Share this spot").then((result) => {
      if (result === "cancelled") return;
      flashShareLabel(shareSpot, "Share this spot", result);
      record("share");
    });
  });

  hide.addEventListener("click", () => {
    onTouch();
    held = false;
    retireHint();
    writeKey(EXPLORE_HIDE_KEY);
    root.hidden = true;
  });

  window.addEventListener(
    "pointerdown",
    (event) => {
      const target = event.target;
      if (target instanceof Element && target.closest("#explore")) return;
      held = false;
    },
    { capture: true }
  );

  const paint = (list: readonly Highlight[]): void => {
    const pressed = chips.querySelector<HTMLButtonElement>(
      "[aria-pressed='true']"
    )?.dataset.highlight;
    chips.replaceChildren();
    if (list.length === 0) {
      root.hidden = true;
      return;
    }
    // Storm and fire names can arrive after Hide. That later paint must
    // not bring the row back, or the welcome examples stay hidden.
    if (!exploreRowWanted(readKey(EXPLORE_HIDE_KEY))) {
      root.hidden = true;
      return;
    }
    for (const highlight of list) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "explore__chip";
      button.dataset.highlight = highlight.id;
      button.textContent = highlight.title;
      button.setAttribute(
        "aria-pressed",
        highlight.id === pressed ? "true" : "false"
      );
      button.addEventListener("click", () => {
        onTouch();
        held = true;
        retireHint();
        for (const chip of chips.querySelectorAll("button")) {
          chip.setAttribute("aria-pressed", "false");
        }
        button.setAttribute("aria-pressed", "true");
        setLine(highlight.line, true);
        next.hidden = false;
        track("explore_chip_tap", { chip: highlight.id });
        record("explore");
        if (highlight.overlayId) host.showOverlay(highlight.overlayId);
        // Storms and fires want the daily photo. Sunrise does not:
        // that photo is flat, so the day/night line would disappear.
        host.open(
          highlight.lat,
          highlight.lon,
          highlight.distance,
          highlight.id !== "sunrise",
          highlight.id === "storm"
        );
      });
      chips.append(button);
    }
    root.hidden = false;
    if (hintOn && line.dataset.kind !== "live") setLine(LOOK_HINT, false);
    fit();
    requestAnimationFrame(fit);
  };

  const fit = (): void => {
    // Keep a fade on overflow so a cut chip still reads as scrollable.
    // A later chip that only peeks a couple of letters is covered, so
    // the first screen never ends on a chopped name beside Hide.
    chips.classList.remove("is-sliver");
    chips.style.removeProperty("--explore-cut");
    const rowBox = row.getBoundingClientRect();
    if (rowBox.height > 0) {
      const next = `${Math.ceil(rowBox.height)}px`;
      if (
        document.documentElement.style.getPropertyValue(
          "--explore-chip-row"
        ) !== next
      ) {
        document.documentElement.style.setProperty("--explore-chip-row", next);
      }
    }
    const phone = window.matchMedia("(max-width: 540px)").matches;
    const overflow = !phone && chips.scrollWidth > chips.clientWidth + 8;
    chips.classList.toggle("is-overflow", overflow);
    if (chips.scrollLeft < 2) chips.scrollLeft = 0;
    if (!overflow) return;
    const rail = chips.getBoundingClientRect();
    let cut = 0;
    for (const chip of chips.querySelectorAll<HTMLElement>(".explore__chip")) {
      const box = chip.getBoundingClientRect();
      const visible =
        Math.min(box.right, rail.right) - Math.max(box.left, rail.left);
      if (
        box.left > rail.left + 8 &&
        visible > 4 &&
        visible < box.width - 2 &&
        visible < 64
      ) {
        cut = Math.max(cut, rail.right - box.left);
      }
    }
    if (cut > 0) {
      chips.style.setProperty("--explore-cut", `${Math.ceil(cut)}px`);
      chips.classList.add("is-sliver");
      chips.classList.remove("is-overflow");
    }
  };
  let fitFrame = 0;
  const scheduleFit = (): void => {
    if (fitFrame) return;
    fitFrame = requestAnimationFrame(() => {
      fitFrame = 0;
      fit();
    });
  };
  window.addEventListener("resize", scheduleFit);
  const chipsWatch = new MutationObserver(() => {
    scheduleFit();
  });
  chipsWatch.observe(chips, { childList: true });
  const rowWatch = new ResizeObserver(() => {
    scheduleFit();
  });
  rowWatch.observe(row);

  return {
    setHighlights: paint,
    setLine,
    retireHint,
    holding: () => held,
  };
}

/**
 * Mount the row and return the per-frame turn. A stored Hide skips the
 * row. The spin still runs, and it stops as soon as the pointer moves.
 */
export function bootExplore(host: ExploreHost): (dt: number) => void {
  // Warm the tapped-spot card after the first view settles, so startup
  // does not wait on that download. A failed warm-up still loads on tap.
  const warmWhatsHere = (): void => {
    void import("../place/whatsHereController").catch((error: unknown) => {
      console.warn("RoamingEye: what's here card failed to load", error);
    });
  };
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(() => warmWhatsHere(), { timeout: 4000 });
  } else {
    window.setTimeout(warmWhatsHere, 1500);
  }
  // A coordinate link already chose the view. Hold the idle turn until the
  // visitor pans, zooms, or presses a key, the same way a search flight does.
  let lastTouch = bootHoldsIdleSpin(
    window.location.hash,
    document.documentElement.dataset.holdIdleSpin === "1"
  )
    ? Number.POSITIVE_INFINITY
    : performance.now();
  const mark = (): void => {
    lastTouch = performance.now();
  };
  window.addEventListener("pointerdown", mark, { capture: true });
  // A hover readout names the point under the cursor. A drift would slide
  // that marker away while the visitor is still reading it.
  window.addEventListener("pointermove", mark, {
    capture: true,
    passive: true,
  });
  window.addEventListener("wheel", mark, { capture: true, passive: true });
  window.addEventListener("keydown", mark);

  let holding = (): boolean => false;
  if (exploreRowWanted(readKey(EXPLORE_HIDE_KEY))) {
    const row = mountRow(host, mark);
    holding = () => row.holding();
    const input: HighlightInput = {};
    const publish = (): void => {
      const dawn = sunriseAim(new Date());
      input.sunrise = dawn ? { ...dawn, distance: sunriseDistance() } : null;
      row.setHighlights(
        buildHighlights({
          ...input,
          phone: window.matchMedia("(max-width: 540px)").matches,
        })
      );
    };
    publish();
    void loadNamer()
      .then(async (nameAt) => {
        const [storm, fire] = await Promise.all([
          loadStorm(nameAt).catch((err: unknown) => {
            console.warn("RoamingEye: explore storms failed", err);
            return null;
          }),
          loadFire(nameAt).catch((err: unknown) => {
            console.warn("RoamingEye: explore fires failed", err);
            return null;
          }),
        ]);
        input.storm = storm;
        input.fire = fire;
        publish();
      })
      .catch((err: unknown) => {
        console.warn("RoamingEye: explore highlights failed", err);
      });
    window.addEventListener("pointerdown", () => row.retireHint(), {
      capture: true,
    });
    window.addEventListener("keydown", () => row.retireHint());
    window.matchMedia("(max-width: 540px)").addEventListener("change", publish);
  }

  // The turn runs on its own clock so the first script does not have to
  // keep a handle. That handle was enough to push the entry over 39.5.
  let last = performance.now();
  const frame = (now: number): void => {
    const radians = idleSpinRadians({
      dtSec: (now - last) / 1000,
      idleForMs: now - lastTouch,
      reduceMotion: host.reduceMotion,
      busy:
        host.busy() ||
        host.welcomeOpen() ||
        holding() ||
        // A place comparison frames both cities. A drift would slide those
        // pins off the open map while the card is still being read.
        placeCompareIsOpen() ||
        // A tapped spot has to stay put while the What's here card is read.
        whatsHereOpen() ||
        // Keyboard aim names the point under the reticle. A drift would
        // rename that point while the visitor is still reading it.
        document.getElementById("globe")?.matches(":focus-visible") === true ||
        // A drawn box has to stay on the map while the visitor reads it.
        document.getElementById("app")?.classList.contains("is-draw-card") ===
          true ||
        document
          .getElementById("app")
          ?.classList.contains("is-draw-summary") === true ||
        // A record place has to stay in the open map while the card is read.
        document.body.classList.contains("extremes-open"),
    });
    last = now;
    if (radians !== 0) turnCamera(host.camera, host.controls, radians);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return () => {};
}

function storyOpen(): boolean {
  const card = document.querySelector(".stories__card");
  return card instanceof HTMLElement && !card.hidden;
}

function introOpen(): boolean {
  const intro = document.getElementById("intro");
  return intro !== null && !intro.hidden;
}

/** The orbit button lives in the tilt dock and says when circling is on. */
function orbiting(): boolean {
  const button = document.querySelector(".tilt-dock__orbit");
  return button?.getAttribute("aria-pressed") === "true";
}

let placeCompareEl: Element | null = null;

function placeCompareIsOpen(): boolean {
  if (placeCompareEl === null || !placeCompareEl.isConnected) {
    placeCompareEl = document.querySelector(".place-compare");
  }
  return placeCompareEl?.classList.contains("is-open") === true;
}

let whatsHereEl: Element | null = null;

function whatsHereOpen(): boolean {
  if (whatsHereEl === null || !whatsHereEl.isConnected) {
    whatsHereEl = document.querySelector(".whats-here");
  }
  return whatsHereEl instanceof HTMLElement && !whatsHereEl.hidden;
}

/** A pair stays framed only while the idle turn leaves the camera alone. */
function compareOpen(): boolean {
  return (
    document.body.classList.contains("compare-places-open") ||
    placeCompareIsOpen()
  );
}

/** Press a map switch the toolbar already drew. The id is its data attribute. */
function pressOverlay(id: string, on: boolean): void {
  const button = document.querySelector<HTMLButtonElement>(
    `[data-overlay="${id}"]`
  );
  if (!button) return;
  if ((button.getAttribute("aria-pressed") === "true") === on) return;
  button.click();
}

/**
 * The first script already has a call that runs after the picture.
 * It passes handles in order so that call stays a few names long.
 * `g` is the short export on that call.
 */
export function mountExplore(
  camera: TurnableCamera,
  controls: TurnableControls,
  flyer: { isFlying: boolean },
  momentum: { isCoasting: boolean },
  tilted: () => boolean,
  dismiss: (options?: { flattenPhone?: boolean }) => void,
  fly: (
    lat: number,
    lon: number,
    distance: number,
    duration?: number,
    gaze?: { pitch: number; heading: number }
  ) => void
): (dt: number) => void {
  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;
  return bootExplore({
    camera,
    controls,
    reduceMotion,
    busy: () =>
      flyer.isFlying ||
      momentum.isCoasting ||
      tilted() ||
      orbiting() ||
      storyOpen() ||
      document.documentElement.dataset.cinema === "1" ||
      document.body.classList.contains("iss-live-following") ||
      compareOpen() ||
      document
        .querySelector(".measure-button")
        ?.getAttribute("aria-pressed") === "true",
    welcomeOpen: introOpen,
    showOverlay: (id) => {
      pressOverlay(id, true);
    },
    open: (lat, lon, distance, plainEarth, keepClouds) => {
      if (introOpen() || storyOpen()) dismiss({ flattenPhone: true });
      // Set the cloud flag before the photo turns on, so the first
      // tiles keep the swirl instead of painting it flat blue.
      void import("../live/today/cloudDetail").then(({ keepCloudDetail }) => {
        keepCloudDetail(keepClouds);
        pressOverlay("today-earth", plainEarth);
        fly(lat, lon, distance, 1.6, { pitch: 0, heading: 0 });
      });
    },
  });
}
