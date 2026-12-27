import { record } from "../../analytics";
import { flashShareLabel, shareOrCopy } from "../../lib/shareLink";
import { dismissComparePlaces } from "../../ui/comparePlacesBridge";
import {
  claimExperience,
  registerExperience,
} from "../../ui/experienceExclusive";
import { COUNTRIES } from "./data";
import {
  countryById,
  nextCountry,
  randomCountry,
  searchCountries,
} from "./lookup";
import { renderCountryDrawer } from "./markup";
import type { CountryFact } from "./types";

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

const COUNTRY_DISTANCE = 1.15;
const CAPITAL_DISTANCE = 0.42;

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

export function mountCountryExplorerDrawer(
  host: CountryExplorerHost
): CountryExplorerHandle {
  const root = document.createElement("div");
  root.className = "country-explorer";
  root.id = "country-explorer";
  root.hidden = true;
  document.body.append(root);

  let query = "";
  let selected: CountryFact = COUNTRIES[0]!;
  let clockTimer: ReturnType<typeof setInterval> | undefined;
  const trigger =
    document.querySelector<HTMLButtonElement>("#countries-button");

  const matches = (): CountryFact[] => searchCountries(query);

  const paint = (keepSearchFocus: boolean): void => {
    const input = root.querySelector<HTMLInputElement>("[data-country-search]");
    const caret = input?.selectionStart ?? query.length;
    root.innerHTML = renderCountryDrawer({
      query,
      matches: matches(),
      selected,
      now: new Date(),
    });
    if (keepSearchFocus) {
      const next = root.querySelector<HTMLInputElement>(
        "[data-country-search]"
      );
      next?.focus();
      next?.setSelectionRange(caret, caret);
    }
  };

  const stopClock = (): void => {
    if (clockTimer !== undefined) {
      clearInterval(clockTimer);
      clockTimer = undefined;
    }
  };

  const startClock = (): void => {
    stopClock();
    clockTimer = setInterval(() => {
      if (root.hidden) return;
      const searchFocused =
        document.activeElement?.matches("[data-country-search]") === true;
      paint(searchFocused);
    }, 15_000);
  };

  const flyCountry = (country: CountryFact): void => {
    host.dismissWelcome();
    host.flyTo(country.capitalLat, country.capitalLon, COUNTRY_DISTANCE);
  };

  const show = (country: CountryFact, fly: boolean): void => {
    selected = country;
    if (!matches().some((row) => row.id === country.id)) query = "";
    paint(false);
    host.announce(`${country.name}. ${country.knownFor}`);
    if (fly) flyCountry(country);
  };

  const close = (): void => {
    if (root.hidden) return;
    root.hidden = true;
    stopClock();
    trigger?.setAttribute("aria-expanded", "false");
    document
      .querySelector("#explore-countries")
      ?.setAttribute("aria-pressed", "false");
    trigger?.focus();
  };

  const open = (): void => {
    registerExperience("countries", close);
    claimExperience("countries");
    closeSiblingDrawers();
    root.hidden = false;
    trigger?.setAttribute("aria-expanded", "true");
    document
      .querySelector("#explore-countries")
      ?.setAttribute("aria-pressed", "true");
    paint(false);
    startClock();
    root.querySelector<HTMLButtonElement>("[data-close-countries]")?.focus();
  };

  root.addEventListener("click", (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (target.closest("[data-close-countries]")) {
      close();
      return;
    }
    const pick = target.closest<HTMLElement>("[data-country-id]");
    if (pick?.dataset.countryId) {
      const country = countryById(pick.dataset.countryId);
      if (country) show(country, true);
      return;
    }
    if (target.closest("[data-fly-capital]")) {
      host.dismissWelcome();
      host.flyTo(selected.capitalLat, selected.capitalLon, CAPITAL_DISTANCE);
      host.announce(`Flying to ${selected.capital}`);
      return;
    }
    if (target.closest("[data-share-country]")) {
      const button = target.closest<HTMLElement>("[data-share-country]");
      void shareOrCopy(location.href, selected.name).then((result) => {
        if (result === "cancelled") return;
        record("share");
        if (!button) return;
        flashShareLabel(button, "Share this spot", result);
      });
      return;
    }
    if (target.closest("[data-over-time-country]")) {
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
    if (target.closest("[data-next-country]")) {
      show(nextCountry(selected.id, matches()), true);
      return;
    }
    if (target.closest("[data-random-country]")) {
      show(randomCountry(selected.id, matches()), true);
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
    const found = matches();
    if (found.length > 0 && !found.some((row) => row.id === selected.id)) {
      selected = found[0]!;
      flyCountry(selected);
    }
    paint(true);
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
    openCountry(id: string) {
      const country = countryById(id);
      if (!country) return;
      query = "";
      open();
      show(country, false);
    },
  };
}
