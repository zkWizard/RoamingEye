import { record } from "../../analytics";
import { flashShareLabel, shareOrCopy } from "../../lib/shareLink";
import { dismissComparePlaces } from "../../ui/comparePlacesBridge";
import {
  claimExperience,
  registerExperience,
} from "../../ui/experienceExclusive";
import {
  loadCountryAtlas,
  type CountryAtlas,
  type CountryCityFacts,
} from "./atlas";
import { COUNTRIES } from "./data";
import { clearCountryExplorerPlace, placeCountryExplorer } from "./layout";
import {
  countriesOnContinent,
  countryById,
  randomCountry,
  searchCountries,
} from "./lookup";
import { renderCountryDrawer } from "./markup";
import type { Continent, CountryFact } from "./types";
import { capitalCloseDistance } from "./view";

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

  const citiesFor = (country: CountryFact | null): CountryCityFacts | null => {
    if (!country || !atlas) return null;
    return atlas.citiesFor(country);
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

  const paint = (keepSearchFocus: boolean): void => {
    const input = root.querySelector<HTMLInputElement>("[data-country-search]");
    const caret = input?.selectionStart ?? query.length;
    root.innerHTML = renderCountryDrawer({
      query,
      matches: matches(),
      selected,
      continent,
      now: new Date(),
      cities: citiesFor(selected),
    });
    if (keepSearchFocus) {
      const next = root.querySelector<HTMLInputElement>(
        "[data-country-search]"
      );
      next?.focus();
      next?.setSelectionRange(caret, caret);
    }
    root.classList.toggle("country-explorer--picked", selected != null);
    root.classList.toggle("country-explorer--searching", Boolean(query.trim()));
    place();
    const panel = root.querySelector<HTMLElement>(".country-explorer__panel");
    if (panel && !keepSearchFocus) panel.scrollTop = 0;
  };

  const stopClock = (): void => {
    if (clockTimer !== undefined) {
      clearInterval(clockTimer);
      clockTimer = undefined;
    }
  };

  const refreshClock = (): void => {
    if (root.hidden || !selected) return;
    const line = root.querySelector("[data-country-time-line]");
    if (!line) return;
    const next = renderCountryDrawer({
      query,
      matches: matches(),
      selected,
      continent,
      now: new Date(),
      cities: citiesFor(selected),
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

  const flyCountry = (country: CountryFact): void => {
    host.dismissWelcome();
    const view = atlas?.viewFor(country);
    if (view) {
      host.flyTo(view.lat, view.lon, view.distance);
      return;
    }
    host.flyTo(country.capitalLat, country.capitalLon, FALLBACK_DISTANCE);
  };

  const show = (country: CountryFact, fly: boolean): void => {
    selected = country;
    query = "";
    continent = null;
    paint(false);
    host.announce(`${country.name}. ${country.knownFor}`);
    if (fly) flyCountry(country);
  };

  const close = (): void => {
    if (root.hidden) return;
    root.hidden = true;
    root.classList.remove("country-explorer--picked");
    stopClock();
    clearCountryExplorerPlace();
    trigger?.setAttribute("aria-expanded", "false");
    document
      .querySelector("#explore-countries")
      ?.setAttribute("aria-pressed", "false");
    const near = document.querySelector<HTMLElement>(".near-here");
    if (near) near.hidden = true;
    const chip =
      document.querySelector<HTMLButtonElement>("#explore-countries");
    if (chip && chip.offsetParent !== null) chip.focus();
    else trigger?.focus();
  };

  const open = (): void => {
    registerExperience("countries", close);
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
    void loadCountryAtlas().then((ready) => {
      atlas = ready;
      if (!root.hidden) paint(false);
    });
  };

  root.addEventListener("click", (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (target.closest("[data-close-countries]")) {
      close();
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
    if (target.closest("[data-fly-country]") && selected) {
      flyCountry(selected);
      host.announce(`Showing ${selected.name} on the globe`);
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
    close();
  });

  window.addEventListener("resize", schedulePlace);
  window.addEventListener("roamingeye:left-rail", schedulePlace);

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
