import { record, track } from "../analytics";
import {
  beginRainVisit,
  newestRainDayForRegion,
  rainViewStillSet,
  rainWonderBlurb,
  rainWonderBounds,
} from "../lib/rainRegion";
import { rainRecordEnd } from "../lib/rainTimeline";
import { decodeViewState } from "../lib/viewState";
import {
  clearLinkedHash,
  shareOrCopy,
  wonderShareUrl,
  writeLinkedHash,
} from "../lib/shareLink";
import { LAYERS, type LayerId, type YearMonth } from "../lib/timeline";
import { WonderCard } from "./card";
import { wonderById, type Wonder, type WonderOverlay } from "./deck";
import {
  liveShowcaseById,
  loadLiveShowcase,
  type LiveShowcaseLoaders,
} from "./live";
import { SHOWCASE_SPOTS, showcaseById } from "./showcase";
import { WonderDeck } from "./shuffle";
import { wonderAnnounce } from "./uiState";

export interface WonderGaze {
  pitch: number;
  heading: number;
}

/** App hooks the lazy wonder chunk needs. Kept small so main.ts stays lean. */
export interface WonderHost {
  flyTo: (lat: number, lon: number, distance: number, gaze: WonderGaze) => void;
  whenFlightDone: () => Promise<void>;
  showPhoto: () => void;
  showLayer: (id: LayerId) => void;
  showDate: (ym: YearMonth) => void;
  pressOverlay: (id: WonderOverlay, on: boolean) => void;
  shareUrl: () => string;
  announce: (message: string) => void;
}

let deck: WonderDeck | undefined;
let card: WonderCard | undefined;
let hostRef: WonderHost | undefined;
let jumpToken = 0;
let currentWonder: Wonder | undefined;
let linkedWonderUsed = false;
let deckKey = "";

/**
 * Load point for the Surprise me button. The deck, shuffle, and card stay
 * out of the first script until someone asks for a wonder.
 */
export async function openSurprise(
  host: WonderHost,
  loaders?: LiveShowcaseLoaders
): Promise<void> {
  hostRef = host;
  const live = await loadLiveShowcase(loaders);
  const spots = [...SHOWCASE_SPOTS, ...live];
  const nextKey = spots.map((spot) => spot.id).join(",");
  if (!deck || deckKey !== nextKey) {
    deck = new WonderDeck(spots);
    deckKey = nextKey;
  }
  card ??= new WonderCard({
    onAnother: () => {
      track("surprise_next");
      record("surprise");
      void jump();
    },
    onShare: () => {
      void shareSpot();
    },
    onOverTime: () => {
      seeWonderOverTime();
    },
    onClose: () => {
      jumpToken += 1;
      card?.hide();
      currentWonder = undefined;
      clearLinkedHash(["wonder"]);
    },
  });
  closeOpenTour();
  track("surprise_open");
  record("surprise");
  const fromHash = document.documentElement.dataset.openWonder === "1";
  delete document.documentElement.dataset.openWonder;
  const linked = decodeViewState(location.hash).wonder;
  const linkedWonder = linked ? spotById(linked) : undefined;
  if (
    fromHash &&
    linkedWonder &&
    currentWonder?.id === linkedWonder.id &&
    card &&
    !card.root.hidden
  ) {
    return;
  }
  const openLinked = Boolean(
    linkedWonder &&
    (fromHash || !linkedWonderUsed || currentWonder?.id !== linkedWonder.id)
  );
  linkedWonderUsed = true;
  await jump(openLinked ? linkedWonder?.id : undefined);
}

function spotById(id: string): Wonder | undefined {
  return showcaseById(id) ?? wonderById(id) ?? liveShowcaseById(id);
}

function closeOpenTour(): void {
  const bar = document.querySelector<HTMLElement>("#tour-bar");
  if (!bar || bar.hidden) return;
  bar.querySelector<HTMLButtonElement>("[data-role='close']")?.click();
}

/** Turn off leftover fire, quake, and storm marks so their keys leave the corner. */
function clearStaleLiveMarks(host: WonderHost): void {
  for (const id of ["fires", "quakes"] as const) {
    host.pressOverlay(id, false);
  }
  const cyclones = document.querySelector<HTMLButtonElement>(
    `[data-overlay="cyclones"]`
  );
  if (cyclones?.getAttribute("aria-pressed") === "true") cyclones.click();
  for (const chip of document.querySelectorAll("#explore .explore__chip")) {
    chip.setAttribute("aria-pressed", "false");
  }
  const line = document.querySelector<HTMLElement>(".explore__line");
  if (line?.dataset.kind === "live") {
    line.hidden = true;
    line.textContent = "";
    delete line.dataset.kind;
  }
  const next = document.querySelector<HTMLElement>(".explore__next");
  if (next) next.hidden = true;
}

async function jump(wonderId?: string): Promise<void> {
  if (!deck || !card || !hostRef) return;
  const token = ++jumpToken;
  const picked = (wonderId && spotById(wonderId)) || deck.next();
  currentWonder = picked;
  clearStaleLiveMarks(hostRef);
  applyLayer(picked, hostRef);
  applyDate(picked, hostRef);
  beginRainVisit();
  for (const id of picked.overlays ?? []) hostRef.pressOverlay(id, true);
  writeLinkedHash({ wonder: picked.id }, ["tour"]);
  hostRef.flyTo(picked.lat, picked.lon, picked.distance, {
    pitch: picked.pitch,
    heading: picked.heading,
  });
  hostRef.announce(wonderAnnounce(picked));
  const setDate = dateFor(picked);
  if (picked.latest && picked.layer === "precip" && setDate) {
    void picturedRainWonder(picked)
      .then((wonder) => {
        if (token !== jumpToken || !hostRef) return;
        const found = wonder.date;
        if (!found || !rainViewStillSet(setDate, found)) return;
        currentWonder = wonder;
        applyDate(wonder, hostRef);
        if (card && !card.root.hidden) card.show(wonder);
      })
      .catch(() => undefined);
  }
  await hostRef.whenFlightDone();
  if (token !== jumpToken) return;
  // Open after landing. A phone whole-Earth fit would otherwise snap the
  // camera back while the card is changing the chrome.
  card.show(currentWonder ?? picked);
}

function applyLayer(wonder: Wonder, host: WonderHost): void {
  if (wonder.layer === "photo") host.showPhoto();
  else host.showLayer(wonder.layer);
}

async function picturedRainWonder(wonder: Wonder): Promise<Wonder> {
  if (!(wonder.latest && wonder.layer === "precip")) return wonder;
  const newest = rainRecordEnd();
  const day = await newestRainDayForRegion(
    rainWonderBounds(wonder.lat, wonder.lon),
    newest
  );
  return {
    ...wonder,
    latest: false,
    date: day,
    blurb: rainWonderBlurb(wonder.id, day, newest, wonder.blurb),
  };
}

function dateFor(wonder: Wonder): YearMonth | undefined {
  if (wonder.latest && wonder.layer === "precip") return rainRecordEnd();
  if (wonder.latest && wonder.layer !== "photo") {
    return LAYERS[wonder.layer].latest;
  }
  return wonder.date;
}

function applyDate(wonder: Wonder, host: WonderHost): void {
  const date = dateFor(wonder);
  if (date) host.showDate(date);
}

function seeWonderOverTime(): void {
  if (!currentWonder) return;
  window.dispatchEvent(
    new CustomEvent("roamingeye:see-over-time", {
      detail: {
        name: currentWonder.name,
        lat: currentWonder.lat,
        lon: currentWonder.lon,
      },
    })
  );
}

async function shareSpot(): Promise<void> {
  if (!hostRef || !card) return;
  const url = currentWonder
    ? wonderShareUrl(currentWonder.id)
    : hostRef.shareUrl();
  const title = currentWonder
    ? `${currentWonder.name}, ${currentWonder.region}`
    : "Share this spot";
  const result = await shareOrCopy(url, title);
  if (result === "cancelled") return;
  record("share");
  if (result === "shared") {
    card.flashShared();
    hostRef.announce("Shared");
  } else {
    card.flashCopied();
    hostRef.announce("Link copied");
  }
}
