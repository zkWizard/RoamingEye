import { record, track } from "../analytics";
import { flashShareLabel, shareOrCopy, spotShareUrl } from "../lib/shareLink";
import { WhatsHereCard } from "../ui/WhatsHereCard";
import { dismissComparePlaces } from "../ui/comparePlacesBridge";
import { claimExperience, registerExperience } from "../ui/experienceExclusive";
import { loadWhatsHere, type WhatsHereSpot } from "./whatsHereLoad";
import {
  clockAt,
  daylightLine,
  instantOffsetHours,
  instantSummary,
  localTimeLine,
  whatsHereView,
} from "./whatsHere";

export interface WhatsHereHost {
  lookCloser(lat: number, lon: number): void;
  compareOverTime(lat: number, lon: number): void;
  seeHistoryChart(lat: number, lon: number): void;
}

let card: WhatsHereCard | null = null;
let abort: AbortController | null = null;
let generation = 0;
let host: WhatsHereHost | null = null;
let spot: WhatsHereSpot | null = null;

/** Open the tapped-spot card. Instant lines show first. */
export function openWhatsHere(
  next: WhatsHereSpot,
  nextHost: WhatsHereHost
): void {
  const gen = ++generation;
  abort?.abort();
  const controller = new AbortController();
  abort = controller;
  host = nextHost;
  spot = next;
  registerExperience("whatshere", closeWhatsHere);
  claimExperience("whatshere");
  dismissComparePlaces();
  document.querySelector<HTMLButtonElement>(".astronaut-card__close")?.click();
  void import("./placeCardController").then((mod) => {
    mod.closePlaceCard();
  });
  window.dispatchEvent(new Event("roamingeye:close-my-places"));
  card ??= new WhatsHereCard({
    lookCloser() {
      track("whats_here_action", { action: "closer" });
      record("whatshere");
      if (spot && host) host.lookCloser(spot.lat, spot.lon);
    },
    compareOverTime() {
      track("whats_here_action", { action: "overtime" });
      record("whatshere");
      if (spot && host) host.compareOverTime(spot.lat, spot.lon);
    },
    seeHistoryChart() {
      track("whats_here_action", { action: "history" });
      record("whatshere");
      if (spot && host) host.seeHistoryChart(spot.lat, spot.lon);
    },
    shareSpot() {
      track("whats_here_action", { action: "share" });
      record("whatshere");
      const href = spot ? spotShareUrl(spot.lat, spot.lon) : location.href;
      void shareOrCopy(href, "Share this spot").then((result) => {
        if (result === "cancelled") return;
        const button = card?.root.querySelector<HTMLElement>(
          ".whats-here__action[data-share]"
        );
        if (button) flashShareLabel(button, "Share this spot", result);
        record("share");
      });
    },
    savePostcard() {
      track("whats_here_action", { action: "postcard" });
      record("whatshere");
      document.querySelector<HTMLButtonElement>("#postcard-link")?.click();
    },
    onClose() {
      generation += 1;
      abort?.abort();
      abort = null;
    },
  });
  track("whats_here_open");
  record("whatshere");
  card.open(instantView(next, Date.now()));
  void loadWhatsHere(next, {
    signal: controller.signal,
    now: Date.now(),
    onUpdate(view) {
      if (gen !== generation) return;
      if (!spot || spot.lat !== next.lat || spot.lon !== next.lon) return;
      card?.apply(view);
    },
  }).catch((error: unknown) => {
    console.warn("RoamingEye: what's here card failed", error);
  });
}

export function closeWhatsHere(): void {
  generation += 1;
  abort?.abort();
  abort = null;
  card?.close();
}

export function lookCloserDistance(current: number): number {
  if (!Number.isFinite(current) || current <= 1.05) return 1.08;
  return Math.max(1.12, Math.min(current * 0.58, current - 0.28));
}

function instantView(next: WhatsHereSpot, now: number) {
  const clock = clockAt(now, instantOffsetHours(next.lon));
  const date = new Date(now);
  return whatsHereView({
    title: "Finding this place",
    summary: instantSummary(
      next.lat,
      date.getUTCMonth() + 1,
      clock?.dayPart ?? null
    ),
    time: clock
      ? localTimeLine(clock)
      : "Local time is not available right now.",
    weather: "",
    sun: daylightLine(next.lat, next.lon, date, clock),
    lat: next.lat,
    lon: next.lon,
  });
}
