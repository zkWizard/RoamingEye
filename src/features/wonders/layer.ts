/**
 * Wonders layer UI: toggle, pins, filter list, and the visit card.
 * Loaded on the first press of the Wonders button.
 */

import type { PerspectiveCamera } from "three";
import { record } from "../../analytics";
import { flashShareLabel, shareOrCopy } from "../../lib/shareLink";
import {
  claimExperience,
  registerExperience,
} from "../../ui/experienceExclusive";
import {
  WONDER_CATEGORY_LABEL,
  WONDER_FILTERS,
  WONDERS_COPY,
  wonderAnnounce,
  type WonderFilterId,
} from "./copy";
import { isWonderFilter } from "./filter";
import { projectWonderPin } from "./pins";
import {
  clearWonderSelection,
  closeWonderLayer,
  closedWonderLayer,
  nextWonder,
  openWonderLayer,
  selectWonder,
  selectedWonder,
  setWonderFilter,
  visibleWonders,
  type WonderLayerState,
} from "./selection";

/** Turn off leftover fire and storm marks so their keys leave the corner. */
function clearStaleLiveMarks(): void {
  for (const id of ["fires", "cyclones"] as const) {
    const button = document.querySelector<HTMLButtonElement>(
      `[data-overlay="${id}"]`
    );
    if (button?.getAttribute("aria-pressed") === "true") button.click();
  }
}

export interface WonderLayerHost {
  camera: PerspectiveCamera;
  flyTo(lat: number, lon: number, distance: number): void;
  showPhoto(): void;
  dismissWelcome(): void;
  announce(message: string): void;
}

export interface WonderLayerHandle {
  open(): void;
  close(): void;
  toggle(): void;
}

export function mountWonderLayer(host: WonderLayerHost): WonderLayerHandle {
  let state: WonderLayerState = closedWonderLayer();

  const toggle =
    document.querySelector<HTMLButtonElement>("#wonders-toggle") ??
    document.createElement("button");
  if (!toggle.id) {
    toggle.type = "button";
    toggle.id = "wonders-toggle";
    toggle.className = "wonders-toggle";
    toggle.textContent = WONDERS_COPY.toggle;
    document.getElementById("app")?.append(toggle);
  }

  const pins = document.createElement("div");
  pins.className = "wonders-pins";
  pins.hidden = true;
  pins.setAttribute("aria-hidden", "true");
  document.getElementById("app")?.append(pins);

  const panel = document.createElement("aside");
  panel.className = "wonders-panel";
  panel.id = "wonders-panel";
  panel.hidden = true;
  panel.setAttribute("aria-label", WONDERS_COPY.panelTitle);
  document.body.append(panel);

  const card = document.createElement("aside");
  card.className = "wonders-visit";
  card.id = "wonders-visit";
  card.hidden = true;
  card.setAttribute("role", "region");
  card.setAttribute("aria-label", "Wonder");
  document.body.append(card);

  const pinButtons = new Map<string, HTMLButtonElement>();

  const paintPins = (): void => {
    const places = visibleWonders(state);
    const keep = new Set(places.map((place) => place.id));
    for (const [id, button] of pinButtons) {
      if (!keep.has(id)) {
        button.remove();
        pinButtons.delete(id);
      }
    }
    for (const place of places) {
      let button = pinButtons.get(place.id);
      if (!button) {
        button = document.createElement("button");
        button.type = "button";
        button.className = "wonders-pin";
        button.dataset.wonder = place.id;
        button.title = place.name;
        button.setAttribute("aria-label", `${place.name}, ${place.region}`);
        pins.append(button);
        pinButtons.set(place.id, button);
      }
      button.classList.toggle("is-selected", place.id === state.selectedId);
    }
    pins.hidden = !state.on;
  };

  const paintPanel = (): void => {
    const places = visibleWonders(state);
    const filters = WONDER_FILTERS.map((filter) => {
      const pressed = filter.id === state.filter ? "true" : "false";
      return `<button type="button" class="wonders-panel__pill" data-filter="${filter.id}" aria-pressed="${pressed}">${filter.label}</button>`;
    }).join("");
    const rows = places
      .map((place) => {
        const current = place.id === state.selectedId ? "true" : "false";
        return `<li><button type="button" class="wonders-panel__row" data-wonder="${place.id}" aria-current="${current}"><span class="wonders-panel__name">${place.name}</span><span class="wonders-panel__region">${place.region}</span></button></li>`;
      })
      .join("");
    panel.innerHTML = `<div class="wonders-panel__head"><h2 class="wonders-panel__title">${WONDERS_COPY.panelTitle}</h2><button type="button" class="wonders-panel__hide" data-hide-list>${WONDERS_COPY.closePanel}</button></div><p class="wonders-panel__hint">${WONDERS_COPY.panelHint}</p><div class="wonders-panel__pills" role="group" aria-label="Place kinds">${filters}</div><ul class="wonders-panel__list">${rows}</ul>`;
    panel.hidden = !state.on || !state.listOpen;
  };

  const paintCard = (): void => {
    const place = selectedWonder(state);
    if (!place || !state.on) {
      card.hidden = true;
      card.replaceChildren();
      return;
    }
    const badge = WONDER_CATEGORY_LABEL[place.category];
    card.innerHTML = `<div class="wonders-visit__head"><div><h2 class="wonders-visit__name">${place.name}</h2><p class="wonders-visit__region">${place.region}</p></div><span class="wonders-visit__badge">${badge}</span></div><p class="wonders-visit__blurb">${place.blurb}</p><p class="wonders-visit__months"><span>${WONDERS_COPY.bestMonths}</span> ${place.bestMonths}</p><div class="wonders-visit__actions"><button type="button" class="wonders-visit__next" data-next-wonder>${WONDERS_COPY.next}</button><button type="button" class="wonders-visit__share" data-share-wonder>${WONDERS_COPY.share}</button><button type="button" class="wonders-visit__over-time" data-over-time-wonder>${WONDERS_COPY.overTime}</button><button type="button" class="wonders-visit__close" data-close-wonder>${WONDERS_COPY.close}</button></div>`;
    card.hidden = false;
  };

  const paintToggle = (): void => {
    toggle.setAttribute("aria-pressed", state.on ? "true" : "false");
    toggle.setAttribute(
      "aria-label",
      state.on ? WONDERS_COPY.toggleOn : WONDERS_COPY.toggleOff
    );
    toggle.classList.toggle("is-on", state.on);
  };

  const paint = (): void => {
    paintToggle();
    paintPins();
    paintPanel();
    paintCard();
  };

  const flyToPlace = (id: string): void => {
    state = selectWonder(state, id);
    const place = selectedWonder(state);
    if (!place) return;
    host.dismissWelcome();
    clearStaleLiveMarks();
    host.showPhoto();
    host.flyTo(place.lat, place.lon, place.distance);
    host.announce(wonderAnnounce(place.name, place.region));
    paint();
  };

  const open = (): void => {
    registerExperience("wonders", close);
    claimExperience("wonders");
    clearStaleLiveMarks();
    state = openWonderLayer(state);
    paint();
  };

  const close = (): void => {
    state = closeWonderLayer();
    paint();
  };

  // Boot already toggles on click. A second listener would flip twice.

  pins.addEventListener("click", (event) => {
    const target = (event.target as HTMLElement | null)?.closest<HTMLElement>(
      "[data-wonder]"
    );
    const id = target?.dataset.wonder;
    if (id) flyToPlace(id);
  });

  panel.addEventListener("click", (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (target.closest("[data-hide-list]")) {
      state = { ...state, listOpen: false };
      paint();
      return;
    }
    const pill = target.closest<HTMLElement>("[data-filter]");
    const filter = pill?.dataset.filter;
    if (filter && isWonderFilter(filter)) {
      state = setWonderFilter(state, filter as WonderFilterId);
      paint();
      return;
    }
    const row = target.closest<HTMLElement>("[data-wonder]");
    const id = row?.dataset.wonder;
    if (id) flyToPlace(id);
  });

  card.addEventListener("click", (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (target.closest("[data-close-wonder]")) {
      state = clearWonderSelection(state);
      paint();
      return;
    }
    if (target.closest("[data-next-wonder]")) {
      state = nextWonder(state);
      const place = selectedWonder(state);
      if (!place) return;
      host.showPhoto();
      host.flyTo(place.lat, place.lon, place.distance);
      host.announce(wonderAnnounce(place.name, place.region));
      paint();
      return;
    }
    const place = selectedWonder(state);
    if (!place) return;
    if (target.closest("[data-share-wonder]")) {
      const button = target.closest<HTMLElement>("[data-share-wonder]");
      void shareOrCopy(location.href, `${place.name}, ${place.region}`).then(
        (result) => {
          if (result === "cancelled") return;
          record("share");
          if (!button) return;
          flashShareLabel(button, WONDERS_COPY.share, result);
        }
      );
      return;
    }
    if (target.closest("[data-over-time-wonder]")) {
      window.dispatchEvent(
        new CustomEvent("roamingeye:see-over-time", {
          detail: { name: place.name, lat: place.lat, lon: place.lon },
        })
      );
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !state.on) return;
    if (state.selectedId) {
      state = clearWonderSelection(state);
      paint();
      return;
    }
    close();
  });

  const tick = (): void => {
    if (state.on) {
      const width = window.innerWidth;
      const height = window.innerHeight;
      for (const place of visibleWonders(state)) {
        const button = pinButtons.get(place.id);
        if (!button) continue;
        const spot = projectWonderPin(
          place.lat,
          place.lon,
          host.camera,
          width,
          height
        );
        button.hidden = !spot.visible;
        if (!spot.visible) continue;
        button.style.transform = `translate(${spot.x}px, ${spot.y}px)`;
      }
    }
    window.requestAnimationFrame(tick);
  };

  paint();
  window.requestAnimationFrame(tick);

  return {
    open,
    close,
    toggle() {
      if (!state.on) open();
      else if (!state.listOpen) {
        state = { ...state, listOpen: true };
        paint();
      } else close();
    },
  };
}
