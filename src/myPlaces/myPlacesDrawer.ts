import { record } from "../analytics";
import { shareOrCopy } from "../lib/shareLink";
import { clearMyPlacesPlace, placeMyPlacesDrawer } from "./layout";
import { renderMyPlacesDrawer } from "./myPlacesMarkup";
import {
  STARTER_SUGGESTIONS,
  browserSpotStorage,
  defaultSpotLabel,
  spotIsWholeGlobe,
  deleteSpot,
  loadSavedSpots,
  renameSpot,
  saveSpot,
  shareLinkForSpot,
  writeSavedSpots,
  type SavedSpot,
  type SavedSpotDraft,
  type SavedSpotView,
  type SpotStorage,
} from "./savedSpots";
import { claimExperience, registerExperience } from "../ui/experienceExclusive";

export interface MyPlacesHost {
  capture(): SavedSpotDraft | null;
  restore(spot: SavedSpotView): void;
  flyTo(lat: number, lon: number, alt: number): void;
  shareBase(): string;
  placeName(): string | null;
  regionName?(): string | null;
  layerName?(): string | null;
  announce(message: string): void;
}

export interface MyPlacesDrawerHandle {
  open(): void;
  close(): void;
  toggle(): void;
  isOpen(): boolean;
  saveCurrent(label?: string): SavedSpot | null;
  spots(): SavedSpot[];
  refresh(): void;
}

export function mountMyPlacesDrawer(
  host: MyPlacesHost,
  storage: SpotStorage = browserSpotStorage()
): MyPlacesDrawerHandle {
  const root = document.createElement("div");
  root.className = "my-places";
  root.hidden = true;
  root.id = "my-places";
  document.body.append(root);

  let spots = loadSavedSpots(storage);
  let renamingId: string | null = null;
  let copiedId: string | null = null;
  let sharedId: string | null = null;
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;
  const trigger =
    document.querySelector<HTMLButtonElement>("#my-places-button");
  const saveButton =
    document.querySelector<HTMLButtonElement>("#save-spot-button");

  let placeFrame = 0;
  const schedulePlace = (): void => {
    if (root.hidden) return;
    if (placeFrame) cancelAnimationFrame(placeFrame);
    placeFrame = requestAnimationFrame(() => {
      placeFrame = 0;
      placeMyPlacesDrawer(root);
    });
  };

  const persist = (): void => {
    writeSavedSpots(storage, spots);
    paintBadge();
  };

  const paintBadge = (): void => {
    const badge = document.querySelector<HTMLElement>("#my-places-badge");
    if (!badge) return;
    const count = spots.length;
    badge.hidden = count === 0;
    badge.textContent = count > 9 ? "9+" : String(count);
    trigger?.setAttribute(
      "aria-label",
      count === 0
        ? "My Places"
        : count === 1
          ? "My Places, 1 saved spot"
          : `My Places, ${count} saved spots`
    );
  };

  const paint = (): void => {
    root.innerHTML = renderMyPlacesDrawer({
      spots,
      renamingId,
      copiedId,
      sharedId,
    });
    const input = root.querySelector<HTMLInputElement>("[data-rename-input]");
    if (input) {
      input.focus();
      input.select();
    }
    schedulePlace();
  };

  const close = (): void => {
    if (root.hidden) return;
    root.hidden = true;
    renamingId = null;
    trigger?.setAttribute("aria-expanded", "false");
    clearMyPlacesPlace();
    trigger?.focus();
  };

  const open = (): void => {
    registerExperience("places", close);
    claimExperience("places");
    spots = loadSavedSpots(storage);
    paint();
    root.hidden = false;
    trigger?.setAttribute("aria-expanded", "true");
    placeMyPlacesDrawer(root);
    root.querySelector<HTMLButtonElement>("[data-close-drawer]")?.focus();
    void import("../ui/comparePlacesBridge").then((mod) => {
      mod.dismissComparePlaces();
    });
    void import("../place/whatsHereController").then((mod) => {
      mod.closeWhatsHere();
    });
    void import("../place/placeCardController").then((mod) => {
      mod.closePlaceCard();
    });
  };

  const saveCurrent = (label?: string): SavedSpot | null => {
    const draft = host.capture();
    if (!draft) return null;
    const closePlace = document.getElementById("close-place");
    const nextLabel =
      label?.trim() ||
      defaultSpotLabel({
        placeName: host.placeName(),
        closePlace:
          closePlace && !closePlace.hidden ? closePlace.textContent : null,
        regionName: host.regionName?.() ?? null,
        layerName: host.layerName?.() ?? null,
        wholeGlobe: spotIsWholeGlobe(draft.alt),
      });
    spots = saveSpot(spots, { ...draft, label: nextLabel });
    persist();
    if (!root.hidden) paint();
    host.announce(`Saved ${nextLabel}`);
    flashSaved();
    return spots[0] ?? null;
  };

  const flashSaved = (): void => {
    if (!saveButton) return;
    const label = saveButton.querySelector(".save-spot-button__label");
    if (!label) return;
    const previous = label.innerHTML;
    label.textContent = "Saved!";
    saveButton.classList.add("save-spot-button--saved");
    window.setTimeout(() => {
      label.innerHTML = previous;
      saveButton.classList.remove("save-spot-button--saved");
    }, 1400);
  };

  const copySpot = async (spot: SavedSpot): Promise<void> => {
    const base = `${host.shareBase()}${location.search}`;
    const url = shareLinkForSpot(spot, base);
    const result = await shareOrCopy(url, spot.label);
    if (result === "cancelled") return;
    record("share");
    if (result !== "shared") {
      copiedId = spot.id;
      sharedId = null;
      paint();
      host.announce("Link copied");
      clearTimeout(copiedTimer);
      copiedTimer = setTimeout(() => {
        copiedId = null;
        if (!root.hidden) paint();
      }, 1400);
      return;
    }
    sharedId = spot.id;
    copiedId = null;
    paint();
    host.announce("Shared");
    clearTimeout(copiedTimer);
    copiedTimer = setTimeout(() => {
      sharedId = null;
      if (!root.hidden) paint();
    }, 1400);
  };

  root.addEventListener("click", (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (target.closest("[data-close-drawer]")) {
      close();
      return;
    }
    if (target.closest("[data-save-now]")) {
      saveCurrent();
      return;
    }
    const starterSave = target.closest<HTMLElement>("[data-starter-save]");
    if (starterSave?.dataset.starterSave) {
      const item = STARTER_SUGGESTIONS.find(
        (entry) => entry.id === starterSave.dataset.starterSave
      );
      if (!item) return;
      spots = saveSpot(spots, item.view);
      persist();
      paint();
      host.announce(`Saved ${item.view.label}`);
      return;
    }
    const starter = target.closest<HTMLElement>("[data-starter]");
    if (starter) {
      const id = starter.dataset.starter;
      const item = STARTER_SUGGESTIONS.find((entry) => entry.id === id);
      if (!item) return;
      host.restore(item.view);
      host.announce(`Going to ${item.title}`);
      close();
      return;
    }
    const openBtn = target.closest<HTMLElement>("[data-open-spot]");
    if (openBtn?.dataset.openSpot) {
      const spot = spots.find((item) => item.id === openBtn.dataset.openSpot);
      if (!spot) return;
      host.restore(spot);
      host.announce(`Going to ${spot.label}`);
      close();
      return;
    }
    const renameBtn = target.closest<HTMLElement>("[data-rename-spot]");
    if (renameBtn?.dataset.renameSpot) {
      const id = renameBtn.dataset.renameSpot;
      if (renamingId === id) {
        const input = root.querySelector<HTMLInputElement>(
          "[data-rename-input]"
        );
        spots = renameSpot(spots, id, input?.value ?? "");
        persist();
        renamingId = null;
        paint();
        host.announce("Name saved");
      } else {
        renamingId = id;
        paint();
      }
      return;
    }
    const copyBtn = target.closest<HTMLElement>("[data-copy-spot]");
    if (copyBtn?.dataset.copySpot) {
      const spot = spots.find((item) => item.id === copyBtn.dataset.copySpot);
      if (spot) void copySpot(spot);
      return;
    }
    const deleteBtn = target.closest<HTMLElement>("[data-delete-spot]");
    if (deleteBtn?.dataset.deleteSpot) {
      const spot = spots.find(
        (item) => item.id === deleteBtn.dataset.deleteSpot
      );
      spots = deleteSpot(spots, deleteBtn.dataset.deleteSpot);
      persist();
      renamingId = null;
      paint();
      if (spot) host.announce(`Removed ${spot.label}`);
    }
  });

  root.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== "Escape") return;
    const input = root.querySelector<HTMLInputElement>("[data-rename-input]");
    if (!input || !renamingId) return;
    if (event.key === "Enter") {
      event.preventDefault();
      spots = renameSpot(spots, renamingId, input.value);
      persist();
      renamingId = null;
      paint();
      host.announce("Name saved");
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      renamingId = null;
      paint();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || root.hidden) return;
    if (renamingId) return;
    close();
  });

  document.addEventListener("pointerdown", (event) => {
    if (root.hidden) return;
    const target = event.target as Node | null;
    if (!target) return;
    if (root.contains(target)) return;
    if (trigger?.contains(target)) return;
    if (saveButton?.contains(target)) return;
    close();
  });

  window.addEventListener("resize", schedulePlace);
  window.addEventListener("roamingeye:left-rail", schedulePlace);
  if (typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(() => schedulePlace());
    for (const selector of [
      "#explore",
      ".tilt-dock",
      "#controls",
      ".search",
      ".surprise-me",
      ".attribution",
    ]) {
      const el = document.querySelector(selector);
      if (el) observer.observe(el);
    }
  }

  paintBadge();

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
    saveCurrent,
    spots() {
      return [...spots];
    },
    refresh() {
      spots = loadSavedSpots(storage);
      paintBadge();
      if (!root.hidden) paint();
    },
  };
}
