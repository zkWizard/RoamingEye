/**
 * Explore row and the idle spin. Loaded after the first picture so the
 * entry script stays the same size. Storms and fires reuse the loaders
 * the map already has. Sunrise is local math. The station stays off
 * this row: asking for it would fetch a satellite group on every visit.
 */

import { classificationLabel, cyclonesDataUrl } from "../live/cyclones/parse";
import { LOOK_HINT } from "./copy";
import {
  buildHighlights,
  type Highlight,
  type HighlightInput,
} from "./highlights";
import {
  idleSpinRadians,
  turnCamera,
  type TurnableCamera,
  type TurnableControls,
} from "./idleSpin";
import { leadStorm, pickFire } from "./pick";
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
  open(lat: number, lon: number, distance: number): void;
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
  };
}

async function loadFire(nameAt: Namer): Promise<HighlightInput["fire"]> {
  const { loadActiveFires } = await import("../live/fires/load");
  const loaded = await loadActiveFires();
  const pick = pickFire(loaded.detections, loaded.perimeters);
  if (!pick) return null;
  const named = nameAt(pick.lat, pick.lon);
  return { ...named, lat: pick.lat, lon: pick.lon, name: pick.name };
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

  row.append(label, chips, hide);
  root.append(row, line);
  document.getElementById("app")?.append(root);

  let hintOn = lookHintWanted(readKey(LOOK_HINT_KEY));
  // A tapped highlight keeps the place in frame. A grab of the Earth
  // lets the idle turn start again.
  let held = false;

  const retireHint = (): void => {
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
  };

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
        if (highlight.overlayId) host.showOverlay(highlight.overlayId);
        host.open(highlight.lat, highlight.lon, highlight.distance);
      });
      chips.append(button);
    }
    root.hidden = false;
    if (hintOn && line.dataset.kind !== "live") setLine(LOOK_HINT, false);
    fit();
    requestAnimationFrame(fit);
  };

  const fit = (): void => {
    const box = chips.getBoundingClientRect();
    let sliver = 0;
    for (const chip of chips.children) {
      if (!(chip instanceof HTMLElement)) continue;
      const rect = chip.getBoundingClientRect();
      const visible =
        Math.min(rect.right, box.right) - Math.max(rect.left, box.left);
      if (visible > 1 && visible < rect.width - 2) sliver = visible;
    }
    // A few pixels of the next chip reads as a cut word. Hide that sliver.
    // A real peek (most of a chip) stays, with a fade, so the row can scroll.
    if (sliver > 1 && sliver < 48) {
      chips.style.setProperty("--explore-cut", `${Math.ceil(sliver + 4)}px`);
      chips.classList.add("is-sliver");
      chips.classList.remove("is-overflow");
      return;
    }
    chips.classList.remove("is-sliver");
    chips.style.removeProperty("--explore-cut");
    chips.classList.toggle(
      "is-overflow",
      chips.scrollWidth > chips.clientWidth + 8
    );
  };
  window.addEventListener("resize", fit);

  return {
    setHighlights: paint,
    setLine,
    retireHint,
    holding: () => held,
  };
}

/**
 * Mount the row and return the per-frame turn. A stored Hide skips the
 * row. The spin still runs, and it stops as soon as the page is touched.
 */
export function bootExplore(host: ExploreHost): (dt: number) => void {
  let lastTouch = performance.now();
  const mark = (): void => {
    lastTouch = performance.now();
  };
  window.addEventListener("pointerdown", mark, { capture: true });
  window.addEventListener("wheel", mark, { capture: true, passive: true });
  window.addEventListener("keydown", mark);

  let holding = (): boolean => false;
  if (exploreRowWanted(readKey(EXPLORE_HIDE_KEY))) {
    const row = mountRow(host, mark);
    holding = () => row.holding();
    const input: HighlightInput = {};
    const publish = (): void => {
      input.sunrise = sunriseAim(new Date());
      row.setHighlights(buildHighlights(input));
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
  }

  return (dt) => {
    const radians = idleSpinRadians({
      dtSec: dt,
      idleForMs: performance.now() - lastTouch,
      reduceMotion: host.reduceMotion,
      busy: host.busy() || host.welcomeOpen() || holding(),
    });
    if (radians === 0) return;
    turnCamera(host.camera, host.controls, radians);
  };
}
