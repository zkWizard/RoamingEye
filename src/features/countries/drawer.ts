import { record } from "../../analytics";
import { flashShareLabel, shareOrCopy } from "../../lib/shareLink";
import { dismissComparePlaces } from "../../ui/comparePlacesBridge";
import {
  claimExperience,
  registerExperience,
} from "../../ui/experienceExclusive";
import { loadCountryAtlas, type CountryAtlas } from "./atlas";
import { COUNTRIES } from "./data";
import {
  clearCountryExplorerPlace,
  countryPhoneLayoutActive,
  measureCountryFrame,
  placeCountryExplorer,
} from "./layout";
import {
  countriesOnContinent,
  countryById,
  randomCountry,
  searchCountries,
} from "./lookup";
import { renderCountryDrawer } from "./markup";
import type { Continent, CountryFact } from "./types";
import { capitalCloseDistance, viewFromFix } from "./view";

export interface CountryExplorerHost {
  flyTo(lat: number, lon: number, distance: number): void;
  dismissWelcome(): void;
  announce(message: string): void;
}

export interface CountryExplorerHandle {
  open(): void;
  close(): void;
  toggle(): void;
  isOpen(): boolean;
  openCountry(id: string): void;
}

const FALLBACK_DISTANCE = 1.35;

function closeSiblingDrawers(): void {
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
  document.querySelector<HTMLButtonElement>(".near-here__close")?.click();
  document.querySelector<HTMLButtonElement>("[data-close-clocks]")?.click();
  document.querySelector<HTMLButtonElement>("[data-close-finder]")?.click();
  document.querySelector<HTMLButtonElement>(".extremes__close")?.click();
  document.querySelector<HTMLButtonElement>(".aurora-panel__close")?.click();
  document.querySelector<HTMLButtonElement>(".guess-where__close")?.click();
  document.querySelector<HTMLButtonElement>(".ocean-currents__close")?.click();
  dismissComparePlaces();
}

function isContinent(value: string): value is Continent {
  return (
    value === "Africa" ||
    value === "Asia" ||
    value === "Europe" ||
    value === "North America" ||
    value === "South America" ||
    value === "Oceania"
  );
}

interface FocusMemo {
  search: boolean;
  caret: number;
  countryId: string | null;
  continent: string | null;
  see: boolean;
  close: boolean;
  another: boolean;
}

function readFocus(root: HTMLElement, query: string): FocusMemo | null {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || !root.contains(active)) return null;
  const search = active.matches("[data-country-search]");
  return {
    search,
    caret:
      search && active instanceof HTMLInputElement
        ? (active.selectionStart ?? query.length)
        : query.length,
    countryId:
      active.closest<HTMLElement>("[data-country-id]")?.dataset.countryId ??
      null,
    continent:
      active.closest<HTMLElement>("[data-continent]")?.dataset.continent ??
      null,
    see: Boolean(active.closest("[data-see-country]")),
    close: Boolean(active.closest("[data-close-countries]")),
    another: Boolean(active.closest("[data-pick-another]")),
  };
}

function restoreFocus(root: HTMLElement, memo: FocusMemo | null): void {
  if (!memo) return;
  if (memo.search) {
    const input = root.querySelector<HTMLInputElement>("[data-country-search]");
    input?.focus();
    input?.setSelectionRange(memo.caret, memo.caret);
    return;
  }
  if (memo.countryId) {
    root
      .querySelector<HTMLElement>(`[data-country-id="${memo.countryId}"]`)
      ?.focus();
    return;
  }
  if (memo.continent) {
    root
      .querySelector<HTMLElement>(`[data-continent="${memo.continent}"]`)
      ?.focus();
    return;
  }
  if (memo.see) {
    root.querySelector<HTMLElement>("[data-see-country]")?.focus();
    return;
  }
  if (memo.close) {
    root.querySelector<HTMLElement>("[data-close-countries]")?.focus();
    return;
  }
  if (memo.another) {
    root.querySelector<HTMLElement>("[data-pick-another]")?.focus();
  }
}

export function mountCountryExplorerDrawer(
  host: CountryExplorerHost
): CountryExplorerHandle {
  const root = document.createElement("div");
  root.className = "country-explorer";
  root.id = "country-explorer";
  root.hidden = true;
  document.body.append(root);

  let query = "";
  let continent: Continent | null = null;
  let selected: CountryFact | null = null;
  let peek = false;
  let atlas: CountryAtlas | null = null;
  let clockTimer: ReturnType<typeof setInterval> | undefined;
  let placeFrame = 0;
  const trigger =
    document.querySelector<HTMLButtonElement>("#countries-button");

  const matches = (): CountryFact[] => {
    if (query.trim()) return searchCountries(query);
    if (continent) return countriesOnContinent(continent);
    return [];
  };

  const place = (): void => {
    placeCountryExplorer(root);
  };

  const schedulePlace = (): void => {
    if (placeFrame) return;
    placeFrame = window.requestAnimationFrame(() => {
      placeFrame = 0;
      place();
    });
  };

  const paint = (keepSearchFocus: boolean, keepPlace = false): void => {
    const memo = keepPlace || keepSearchFocus ? readFocus(root, query) : null;
    const panel = root.querySelector<HTMLElement>(".country-explorer__panel");
    const scroll = keepPlace ? (panel?.scrollTop ?? 0) : 0;
    root.innerHTML = renderCountryDrawer({
      query,
      matches: matches(),
      selected,
      continent,
      now: new Date(),
      peek,
    });
    if (keepSearchFocus) {
      const next = root.querySelector<HTMLInputElement>(
        "[data-country-search]"
      );
      next?.focus();
      next?.setSelectionRange(
        memo?.caret ?? query.length,
        memo?.caret ?? query.length
      );
    } else if (keepPlace) {
      restoreFocus(root, memo);
    }
    root.classList.toggle("country-explorer--picked", selected != null);
    root.classList.toggle("country-explorer--searching", Boolean(query.trim()));
    root.classList.toggle("country-explorer--peek", peek);
    place();
    const nextPanel = root.querySelector<HTMLElement>(
      ".country-explorer__panel"
    );
    if (nextPanel) nextPanel.scrollTop = keepPlace ? scroll : 0;
  };

  const stopClock = (): void => {
    if (clockTimer !== undefined) {
      clearInterval(clockTimer);
      clockTimer = undefined;
    }
  };

  const refreshClock = (): void => {
    if (root.hidden || !selected || peek) return;
    const line = root.querySelector("[data-country-time-line]");
    if (!line) return;
    const next = renderCountryDrawer({
      query,
      matches: matches(),
      selected,
      continent,
      now: new Date(),
      peek,
    });
    const holder = document.createElement("div");
    holder.innerHTML = next;
    const fresh = holder.querySelector("[data-country-time-line]");
    if (fresh?.textContent) line.textContent = fresh.textContent;
  };

  const startClock = (): void => {
    stopClock();
    clockTimer = setInterval(refreshClock, 15_000);
  };

  const ensureAtlas = (): void => {
    if (atlas) return;
    void loadCountryAtlas()
      .then((ready) => {
        atlas = ready;
        if (!root.hidden) {
          paint(false, true);
          if (selected) flyCountry(selected);
        }
      })
      .catch(() => {
        atlas = null;
      });
  };

  const flyCountry = (country: CountryFact): void => {
    host.dismissWelcome();
    const fix = atlas?.fixFor(country);
    if (fix) {
      const view = viewFromFix(fix, measureCountryFrame(root));
      host.flyTo(view.lat, view.lon, view.distance);
      return;
    }
    host.flyTo(country.capitalLat, country.capitalLon, FALLBACK_DISTANCE);
  };

  const show = (country: CountryFact, fly: boolean): void => {
    selected = country;
    peek = countryPhoneLayoutActive();
    query = "";
    continent = null;
    paint(false);
    host.announce(`${country.name}. ${country.knownFor}`);
    if (fly) {
      window.requestAnimationFrame(() => flyCountry(country));
    }
  };

  const close = (restoreFocusToChip = true): void => {
    if (root.hidden) return;
    root.hidden = true;
    peek = false;
    root.classList.remove("country-explorer--picked");
    root.classList.remove("country-explorer--peek");
    stopClock();
    clearCountryExplorerPlace();
    trigger?.setAttribute("aria-expanded", "false");
    document
      .querySelector("#explore-countries")
      ?.setAttribute("aria-pressed", "false");
    const near = document.querySelector<HTMLElement>(".near-here");
    if (near) near.hidden = true;
    if (!restoreFocusToChip) return;
    const chip =
      document.querySelector<HTMLButtonElement>("#explore-countries");
    if (chip && chip.offsetParent !== null) chip.focus();
    else trigger?.focus();
  };

  const open = (): void => {
    registerExperience("countries", () => close(false));
    claimExperience("countries");
    closeSiblingDrawers();
    root.hidden = false;
    root.classList.toggle("country-explorer--picked", selected != null);
    trigger?.setAttribute("aria-expanded", "true");
    document
      .querySelector("#explore-countries")
      ?.setAttribute("aria-pressed", "true");
    paint(false);
    startClock();
    const starter = root.querySelector<HTMLButtonElement>(
      ".country-explorer__starter"
    );
    starter?.focus();
    ensureAtlas();
  };

  root.addEventListener("click", (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (target.closest("[data-close-countries]")) {
      close(true);
      return;
    }
    if (target.closest("[data-pick-another]")) {
      selected = null;
      peek = false;
      query = "";
      continent = null;
      paint(false);
      root
        .querySelector<HTMLButtonElement>(".country-explorer__starter")
        ?.focus();
      return;
    }
    const continentPick = target.closest<HTMLElement>("[data-continent]");
    if (continentPick?.dataset.continent) {
      const next = continentPick.dataset.continent;
      if (isContinent(next)) {
        continent = continent === next ? null : next;
        query = "";
        paint(false);
      }
      return;
    }
    const pick = target.closest<HTMLElement>("[data-country-id]");
    if (pick?.dataset.countryId) {
      const country = countryById(pick.dataset.countryId);
      if (country) show(country, true);
      return;
    }
    if (target.closest("[data-see-country]") && selected) {
      peek = !peek;
      paint(false);
      window.requestAnimationFrame(() => {
        if (selected) flyCountry(selected);
      });
      host.announce(
        peek
          ? `Showing ${selected.name} on the globe`
          : `${selected.name} facts`
      );
      return;
    }
    if (target.closest("[data-fly-capital]") && selected) {
      host.dismissWelcome();
      host.flyTo(
        selected.capitalLat,
        selected.capitalLon,
        capitalCloseDistance()
      );
      host.announce(`Flying to ${selected.capital}`);
      return;
    }
    if (target.closest("[data-share-country]") && selected) {
      const button = target.closest<HTMLElement>("[data-share-country]");
      void shareOrCopy(location.href, selected.name).then((result) => {
        if (result === "cancelled") return;
        record("share");
        if (!button) return;
        flashShareLabel(button, "Share this spot", result);
      });
      return;
    }
    if (target.closest("[data-over-time-country]") && selected) {
      window.dispatchEvent(
        new CustomEvent("roamingeye:see-over-time", {
          detail: {
            name: selected.name,
            lat: selected.capitalLat,
            lon: selected.capitalLon,
          },
        })
      );
      return;
    }
    if (target.closest("[data-random-country]")) {
      const pool = matches().length > 0 ? matches() : COUNTRIES;
      const current = selected?.id ?? "";
      show(randomCountry(current, pool), true);
    }
  });

  root.addEventListener("input", (event) => {
    const target = event.target;
    if (
      !(target instanceof HTMLInputElement) ||
      !target.matches("[data-country-search]")
    ) {
      return;
    }
    query = target.value;
    if (query.trim()) continent = null;
    paint(true);
  });

  root.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    const target = event.target;
    if (
      !(target instanceof HTMLInputElement) ||
      !target.matches("[data-country-search]")
    ) {
      return;
    }
    const first = matches()[0];
    if (!first) return;
    event.preventDefault();
    show(first, true);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || root.hidden) return;
    close(true);
  });

  window.addEventListener("resize", schedulePlace);
  window.addEventListener("roamingeye:left-rail", schedulePlace);

  return {
    open,
    close() {
      close(true);
    },
    toggle() {
      if (root.hidden) open();
      else close(true);
    },
    isOpen() {
      return !root.hidden;
    },
    openCountry(id: string) {
      const country = countryById(id);
      if (!country) return;
      query = "";
      continent = null;
      open();
      show(country, false);
    },
  };
}
