import { record, track } from "../../analytics";
import type { CountryExplorerHandle, CountryExplorerHost } from "./drawer";
import "./countries.css";

let host: CountryExplorerHost | undefined;
let drawer: Promise<CountryExplorerHandle> | undefined;
let pendingName: string | null = null;

function loadDrawer(): Promise<CountryExplorerHandle> {
  drawer ??= import("./drawer").then(({ mountCountryExplorerDrawer }) => {
    if (!host) {
      throw new Error("Country explorer host is missing");
    }
    return mountCountryExplorerDrawer(host);
  });
  return drawer;
}

function placeExploreChip(): void {
  const row = document.querySelector("#explore .explore__row");
  if (!row || document.getElementById("explore-countries")) return;
  const chips = row.querySelector(".explore__chips");
  const chip = document.createElement("button");
  chip.type = "button";
  chip.id = "explore-countries";
  chip.className = "explore__chip country-explorer__chip";
  chip.textContent = "Countries";
  chip.setAttribute("aria-pressed", "false");
  chip.addEventListener("click", () => {
    track("explore_chip_tap", { chip: "countries" });
    record("explore");
    void loadDrawer().then((handle) => handle.toggle());
  });
  if (chips) chips.prepend(chip);
  else row.append(chip);
  if (chips instanceof HTMLElement) chips.scrollLeft = 0;
  window.dispatchEvent(new Event("resize"));
}

function watchExploreRow(): void {
  placeExploreChip();
  const app = document.getElementById("app");
  if (!app) return;
  const observer = new MutationObserver(() => {
    placeExploreChip();
    const explore = document.getElementById("explore");
    if (explore && !explore.hidden) placeExploreChip();
  });
  observer.observe(app, { childList: true, subtree: true });
}

/**
 * Wire Countries in More, on the Explore row, and from search.
 * The drawer and fact list load on the first open.
 */
export function mountCountryExplorer(nextHost: CountryExplorerHost): void {
  host = nextHost;
  watchExploreRow();

  document.querySelector("#countries-button")?.addEventListener("click", () => {
    void loadDrawer().then((handle) => handle.toggle());
  });

  if (pendingName) {
    const name = pendingName;
    pendingName = null;
    void openCountryByName(name);
  }
}

/** Open the card for a searched country. False when this list has no match. */
export async function openCountryByName(name: string): Promise<boolean> {
  const { findCountry } = await import("./lookup");
  const country = findCountry(name);
  if (!country) return false;
  if (!host) {
    pendingName = name;
    return true;
  }
  const handle = await loadDrawer();
  handle.openCountry(country.id);
  return true;
}
