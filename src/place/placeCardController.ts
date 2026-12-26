import { fetchJson } from "../lib/net";
import { record } from "../analytics";
import { flashShareLabel, shareOrCopy } from "../lib/shareLink";
import { watchLeftRail } from "../ui/leftRailStack";
import { PlaceCard, PLACE_CARD_COPY } from "../ui/PlaceCard";
import { loadPlaceBrief } from "./placeCardLoad";
import {
  instantPlaceBrief,
  packPlaceBrief,
  placeCacheKey,
  recallPlaceBrief,
  rememberPlaceBrief,
  unpackPlaceBrief,
  type NearbyEvent,
  type PlaceBrief,
  type PlaceTarget,
} from "./placeBrief";

export interface PlaceCardGlobeHost {
  showOnGlobe(kind: NearbyEvent["kind"], lat: number, lon: number): void;
}

const STORAGE_KEY = "roamingeye.place-card.v1";
const STORAGE_LIMIT = 8;

let card: PlaceCard | null = null;
let abort: AbortController | null = null;
let generation = 0;
let current: PlaceTarget | null = null;
let globeHost: PlaceCardGlobeHost | null = null;

/** Open the place card. The name shows at once. The rest fills in. */
export function openPlaceCard(
  place: PlaceTarget,
  host: PlaceCardGlobeHost
): void {
  const gen = ++generation;
  abort?.abort();
  const controller = new AbortController();
  abort = controller;
  current = place;
  globeHost = host;
  card ??= new PlaceCard({
    showOnGlobe(kind, lat, lon) {
      globeHost?.showOnGlobe(kind, lat, lon);
    },
    seeOverTime() {
      if (!current) return;
      window.dispatchEvent(
        new CustomEvent("roamingeye:see-over-time", { detail: current })
      );
    },
    shareSpot() {
      const title = current?.name ?? "Share this spot";
      void shareOrCopy(location.href, title).then((result) => {
        if (result === "cancelled") return;
        record("share");
        const button = card?.shareButton();
        if (button) flashShareLabel(button, PLACE_CARD_COPY.share, result);
      });
    },
    savePostcard() {
      document.querySelector<HTMLButtonElement>("#postcard-link")?.click();
    },
  });
  void import("./whatsHereController").then((mod) => {
    mod.closeWhatsHere();
  });
  window.dispatchEvent(new Event("roamingeye:close-my-places"));
  card.open(place.name);
  watchLeftRail();
  const key = placeCacheKey(place.name, place.lat, place.lon);
  const now = Date.now();
  const cached = recallAny(key, now);
  card.apply(cached ?? instantPlaceBrief(place, now));
  watchLeftRail();

  void loadPlaceBrief(place, {
    signal: controller.signal,
    now,
    fetchJson: (url, signal) =>
      fetchJson(url, { signal, retries: 1, timeoutMs: 8000 }),
    onUpdate(brief) {
      if (gen !== generation) return;
      card?.apply({ ...brief, name: place.name });
      watchLeftRail();
    },
  })
    .then((brief) => {
      if (gen !== generation || controller.signal.aborted) return;
      const ready = { ...brief, name: place.name };
      card?.apply(ready);
      watchLeftRail();
      rememberPlaceBrief(key, ready, Date.now());
      writeStored(key, ready, Date.now());
    })
    .catch((error: unknown) => {
      console.warn("RoamingEye: place card failed", error);
    });
}

export function closePlaceCard(): void {
  generation += 1;
  abort?.abort();
  abort = null;
  current = null;
  card?.close();
  watchLeftRail();
}

function recallAny(key: string, now: number): PlaceBrief | null {
  const memory = recallPlaceBrief(key, now);
  if (memory) return memory;
  const stored = readStored(key, now);
  if (!stored) return null;
  rememberPlaceBrief(key, stored, now);
  return stored;
}

function readStored(key: string, now: number): PlaceBrief | null {
  try {
    const raw = sessionStorage.getItem(`${STORAGE_KEY}:${key}`);
    if (!raw) return null;
    return unpackPlaceBrief(raw, now);
  } catch {
    return null;
  }
}

function writeStored(key: string, brief: PlaceBrief, now: number): void {
  try {
    sessionStorage.setItem(`${STORAGE_KEY}:${key}`, packPlaceBrief(brief, now));
    trimStored();
  } catch {
    // A full or blocked store still leaves the in-memory copy.
  }
}

function trimStored(): void {
  const prefix = `${STORAGE_KEY}:`;
  const keys: string[] = [];
  for (let i = 0; i < sessionStorage.length; i += 1) {
    const key = sessionStorage.key(i);
    if (key?.startsWith(prefix)) keys.push(key);
  }
  if (keys.length <= STORAGE_LIMIT) return;
  for (const key of keys.slice(0, keys.length - STORAGE_LIMIT)) {
    sessionStorage.removeItem(key);
  }
}
