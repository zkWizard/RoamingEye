import type { LayerId } from "../lib/timeline";
import { WonderCard } from "./card";
import { WONDERS, type Wonder } from "./deck";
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

/**
 * Load point for the Surprise me button. The deck, shuffle, and card stay
 * out of the first script until someone asks for a wonder.
 */
export async function openSurprise(host: WonderHost): Promise<void> {
  hostRef = host;
  deck ??= new WonderDeck(WONDERS);
  card ??= new WonderCard({
    onAnother: () => {
      void jump();
    },
    onShare: () => {
      void shareSpot();
    },
    onClose: () => {
      card?.hide();
    },
  });
  await jump();
}

async function jump(): Promise<void> {
  if (!deck || !card || !hostRef) return;
  const token = ++jumpToken;
  const wonder = deck.next();
  applyLayer(wonder, hostRef);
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

async function shareSpot(): Promise<void> {
  if (!hostRef || !card) return;
  const url = hostRef.shareUrl();
  try {
    await navigator.clipboard.writeText(url);
    card.flashCopied();
    hostRef.announce("Link copied");
  } catch {
    window.prompt("Copy this link:", url);
  }
}
