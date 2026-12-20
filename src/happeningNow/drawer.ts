/**
 * Happening Now drawer. The feed aggregator and this panel load on the
 * first press so the first globe script stays small.
 */

import type { PulseFilter } from "./copy";
import type { PulseItem, PulseSnapshot } from "./aggregate";
import { claimExperience, registerExperience } from "../ui/experienceExclusive";
import { loadPulseSnapshot } from "./load";
import { renderPulseDrawer } from "./markup";

export interface HappeningNowHost {
  flyTo(lat: number, lon: number, distance: number): void;
  showOverlay(id: string): void;
  showPhoto(): void;
  dismissWelcome(): void;
  announce(message: string): void;
}

export interface HappeningNowHandle {
  open(): void;
  close(): void;
  toggle(): void;
  isOpen(): boolean;
}

export function mountHappeningNowDrawer(
  host: HappeningNowHost
): HappeningNowHandle {
  const root = document.createElement("div");
  root.className = "happening-now-drawer";
  root.id = "happening-now-drawer";
  root.hidden = true;
  document.body.append(root);

  const trigger = document.querySelector<HTMLButtonElement>("#happening-now");
  let snapshot: PulseSnapshot | null = null;
  let filter: PulseFilter = "all";
  let loading = false;
  let loadTicket = 0;

  const paint = (): void => {
    root.innerHTML = renderPulseDrawer({
      snapshot,
      filter,
      loading,
      now: Date.now(),
    });
  };

  const closePlaces = (): void => {
    const places = document.getElementById("my-places");
    if (places) places.hidden = true;
    document
      .querySelector("#my-places-button")
      ?.setAttribute("aria-expanded", "false");
  };

  const close = (): void => {
    if (root.hidden) return;
    root.hidden = true;
    trigger?.setAttribute("aria-expanded", "false");
    trigger?.focus();
  };

  const refresh = async (): Promise<void> => {
    const ticket = ++loadTicket;
    loading = true;
    paint();
    try {
      const next = await loadPulseSnapshot();
      if (ticket !== loadTicket) return;
      snapshot = next;
    } catch (err) {
      console.warn("RoamingEye: happening now refresh failed", err);
      if (ticket !== loadTicket) return;
      if (!snapshot) snapshot = null;
    } finally {
      if (ticket === loadTicket) {
        loading = false;
        if (!root.hidden) paint();
      }
    }
  };

  const open = (): void => {
    registerExperience("happening", close);
    claimExperience("happening");
    closePlaces();
    root.hidden = false;
    trigger?.setAttribute("aria-expanded", "true");
    paint();
    root.querySelector<HTMLButtonElement>("[data-close-pulse]")?.focus();
    void refresh();
  };

  const flyTo = (item: PulseItem): void => {
    host.dismissWelcome();
    if (item.photo) host.showPhoto();
    host.showOverlay(item.overlayId);
    host.flyTo(item.lat, item.lon, item.distance);
    host.announce(item.headline);
    close();
  };

  root.addEventListener("click", (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (target.closest("[data-close-pulse]")) {
      close();
      return;
    }
    if (target.closest("[data-refresh]")) {
      void refresh();
      return;
    }
    const tab = target.closest<HTMLElement>("[data-filter]");
    if (tab?.dataset.filter) {
      const next = tab.dataset.filter;
      if (
        next === "all" ||
        next === "quakes" ||
        next === "storms" ||
        next === "fires" ||
        next === "station"
      ) {
        filter = next;
        paint();
      }
      return;
    }
    const fly = target.closest<HTMLElement>("[data-fly]");
    if (fly?.dataset.fly && snapshot) {
      const item = snapshot.items.find((entry) => entry.id === fly.dataset.fly);
      if (item) flyTo(item);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || root.hidden) return;
    close();
  });

  paint();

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
