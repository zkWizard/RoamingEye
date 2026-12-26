import { record, track } from "../analytics";
import { decodeViewState } from "../lib/viewState";
import {
  clearLinkedHash,
  shareOrCopy,
  wonderShareUrl,
  writeLinkedHash,
} from "../lib/shareLink";
import type { LayerId } from "../lib/timeline";
import { WonderCard } from "./card";
import { WONDERS, wonderById, type Wonder } from "./deck";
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
  shareUrl: () => string;
  announce: (message: string) => void;
}

let deck: WonderDeck | undefined;
let card: WonderCard | undefined;
let hostRef: WonderHost | undefined;
let jumpToken = 0;
let currentWonder: Wonder | undefined;
let linkedWonderUsed = false;

/**
 * Load point for the Surprise me button. The deck, shuffle, and card stay
 * out of the first script until someone asks for a wonder.
 */
export async function openSurprise(host: WonderHost): Promise<void> {
  hostRef = host;
  deck ??= new WonderDeck(WONDERS);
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
  const linkedWonder = linked ? wonderById(linked) : undefined;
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

function closeOpenTour(): void {
  const bar = document.querySelector<HTMLElement>("#tour-bar");
  if (!bar || bar.hidden) return;
  bar.querySelector<HTMLButtonElement>("[data-role='close']")?.click();
}

/** Turn off leftover fire and storm marks so their keys leave the corner. */
function clearStaleLiveMarks(): void {
  for (const id of ["fires", "cyclones"] as const) {
    const button = document.querySelector<HTMLButtonElement>(
      `[data-overlay="${id}"]`
    );
    if (button?.getAttribute("aria-pressed") === "true") button.click();
  }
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
  const wonder = (wonderId && wonderById(wonderId)) || deck.next();
  currentWonder = wonder;
  clearStaleLiveMarks();
  applyLayer(wonder, hostRef);
  writeLinkedHash({ wonder: wonder.id }, ["tour"]);
  hostRef.flyTo(wonder.lat, wonder.lon, wonder.distance, {
    pitch: wonder.pitch,
    heading: wonder.heading,
  });
  hostRef.announce(wonderAnnounce(wonder));
  await hostRef.whenFlightDone();
  if (token !== jumpToken) return;
  // Open after landing. A phone whole-Earth fit would otherwise snap the
  // camera back while the card is changing the chrome.
  card.show(wonder);
}

function applyLayer(wonder: Wonder, host: WonderHost): void {
  if (wonder.layer === "photo") host.showPhoto();
  else host.showLayer(wonder.layer);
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
