/**
 * Happening Now drawer. The feed aggregator and this panel load on the
 * first press so the first globe script stays small.
 */

import { record } from "../analytics";
import { flashShareLabel, shareOrCopy, spotShareUrl } from "../lib/shareLink";
import { claimExperience, registerExperience } from "../ui/experienceExclusive";
import type { PulseItem, PulseSnapshot } from "./aggregate";
import type { PulseFilter } from "./copy";
import { loadPulseSnapshot } from "./load";
import { renderPulseDetail, renderPulseDrawer } from "./markup";
import { scrollToRevealTab, tabOverflow } from "./scroll";
import { watchHappeningNowStack } from "./stack";

export interface HappeningNowHost {
  flyTo(lat: number, lon: number, distance: number): void;
  showOverlay(id: string): void;
  showPhoto(): void;
  showLayer(id: string): void;
  dismissWelcome(): void;
  announce(message: string): void;
}

export interface HappeningNowHandle {
  open(): void;
  close(): void;
  toggle(): void;
  isOpen(): boolean;
}

const FILTERS: readonly PulseFilter[] = [
  "all",
  "quakes",
  "fires",
  "storms",
  "volcanoes",
  "station",
];

function isFilter(value: string): value is PulseFilter {
  return (FILTERS as readonly string[]).includes(value);
}

export function mountHappeningNowDrawer(
  host: HappeningNowHost
): HappeningNowHandle {
  const root = document.createElement("div");
  root.className = "happening-now-drawer";
  root.id = "happening-now-drawer";
  root.hidden = true;
  document.body.append(root);

  const detail = document.createElement("div");
  detail.className = "happening-now-detail";
  detail.id = "happening-now-detail";
  detail.hidden = true;
  document.body.append(detail);

  const trigger = document.querySelector<HTMLButtonElement>("#happening-now");
  let snapshot: PulseSnapshot | null = null;
  let filter: PulseFilter = "all";
  let loading = false;
  let loadTicket = 0;
  let selected: PulseItem | null = null;

  const syncTabRow = (tabs: HTMLElement): void => {
    const overflow = tabOverflow(
      tabs.scrollLeft,
      tabs.scrollWidth,
      tabs.clientWidth
    );
    if (overflow === "none") tabs.removeAttribute("data-overflow");
    else tabs.dataset.overflow = overflow;
  };

  const keepSelectedTabInView = (tabs: HTMLElement): void => {
    const selectedTab = tabs.querySelector<HTMLElement>(
      '.happening-now__tab[aria-pressed="true"]'
    );
    if (!selectedTab) return;
    const view = tabs.getBoundingClientRect();
    const tab = selectedTab.getBoundingClientRect();
    tabs.scrollLeft = scrollToRevealTab(
      tabs.scrollLeft,
      tab.left,
      tab.right,
      view.left,
      view.right
    );
  };

  const paint = (): void => {
    const tabs = root.querySelector<HTMLElement>(".happening-now__tabs");
    const body = root.querySelector<HTMLElement>(".happening-now__body");
    const tabScroll = tabs?.scrollLeft ?? 0;
    const bodyScroll = body?.scrollTop ?? 0;
    root.innerHTML = renderPulseDrawer({
      snapshot,
      filter,
      loading,
      now: Date.now(),
    });
    const nextTabs = root.querySelector<HTMLElement>(".happening-now__tabs");
    const nextBody = root.querySelector<HTMLElement>(".happening-now__body");
    if (nextTabs) {
      nextTabs.scrollLeft = tabScroll;
      keepSelectedTabInView(nextTabs);
      syncTabRow(nextTabs);
      nextTabs.addEventListener("scroll", () => syncTabRow(nextTabs), {
        passive: true,
      });
    }
    if (nextBody) nextBody.scrollTop = bodyScroll;
    watchHappeningNowStack();
  };

  const paintDetail = (): void => {
    if (!selected) {
      detail.hidden = true;
      detail.innerHTML = "";
      return;
    }
    detail.hidden = false;
    detail.innerHTML = renderPulseDetail(selected, Date.now());
    watchHappeningNowStack();
  };

  const closePlaces = (): void => {
    const places = document.getElementById("my-places");
    if (places) places.hidden = true;
    document
      .querySelector("#my-places-button")
      ?.setAttribute("aria-expanded", "false");
  };

  const hideDetail = (): void => {
    selected = null;
    paintDetail();
    watchHappeningNowStack();
  };

  const close = (): void => {
    hideDetail();
    if (root.hidden) return;
    root.hidden = true;
    trigger?.setAttribute("aria-expanded", "false");
    trigger?.focus();
    watchHappeningNowStack();
  };

  const refresh = async (): Promise<void> => {
    const ticket = ++loadTicket;
    loading = true;
    paint();
    try {
      const next = await loadPulseSnapshot(
        {},
        {
          onPartial: (partial) => {
            if (ticket !== loadTicket) return;
            snapshot = partial;
            if (!root.hidden) paint();
          },
        }
      );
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
    hideDetail();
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
    root.hidden = true;
    trigger?.setAttribute("aria-expanded", "false");
    selected = item;
    paintDetail();
    // The quake legend can grow the phone dock after the card opens.
    window.dispatchEvent(new Event("resize"));
    detail.querySelector<HTMLButtonElement>("[data-close-detail]")?.focus();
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
    if (tab?.dataset.filter && isFilter(tab.dataset.filter)) {
      filter = tab.dataset.filter;
      paint();
      root
        .querySelector<HTMLButtonElement>(
          `[data-filter="${tab.dataset.filter}"]`
        )
        ?.focus();
      return;
    }
    const fly = target.closest<HTMLElement>("[data-fly]");
    if (fly?.dataset.fly && snapshot) {
      const item = snapshot.items.find((entry) => entry.id === fly.dataset.fly);
      if (item) flyTo(item);
    }
  });

  detail.addEventListener("click", (event) => {
    const target = event.target as HTMLElement | null;
    if (!target || !selected) return;
    if (target.closest("[data-close-detail]")) {
      hideDetail();
      trigger?.focus();
      return;
    }
    if (target.closest("[data-share-spot]")) {
      const button = target.closest<HTMLButtonElement>("[data-share-spot]");
      const href = spotShareUrl(selected.lat, selected.lon);
      void shareOrCopy(href, selected.headline).then((result) => {
        if (!button || result === "cancelled") return;
        flashShareLabel(button, "Share this spot", result);
        record("share");
      });
      return;
    }
    if (target.closest("[data-over-time]") && selected.overTimeLayer) {
      host.showLayer(selected.overTimeLayer);
      host.announce(`Showing ${selected.place} over time`);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (!detail.hidden) {
      hideDetail();
      trigger?.focus();
      return;
    }
    if (root.hidden) return;
    close();
  });

  window.addEventListener("resize", () => {
    const tabs = root.querySelector<HTMLElement>(".happening-now__tabs");
    if (!tabs || root.hidden) return;
    keepSelectedTabInView(tabs);
    syncTabRow(tabs);
  });

  paint();
  watchHappeningNowStack();

  return {
    open,
    close,
    toggle() {
      if (root.hidden && detail.hidden) open();
      else close();
    },
    isOpen() {
      return !root.hidden || !detail.hidden;
    },
  };
}
