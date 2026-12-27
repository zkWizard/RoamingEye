/**
 * Northern Lights view. The button wires after the first picture, and
 * the panel, glow, and forecast load on the first open.
 */

import type { Scene } from "three";
import type { AuroraForecast, NearbyPlace } from "./forecast";
import { auroraOpenGaze, auroraOpenView, auroraSpotGaze } from "./frame";
import type { AuroraGlow } from "./glow";
import type { AuroraPanel } from "./panel";

export interface AuroraView {
  lat: number;
  lon: number;
  distance: number;
  pitch: number;
  heading: number;
}

export interface AuroraHost {
  scene: Scene;
  flyTo(
    lat: number,
    lon: number,
    distance: number,
    gaze?: { pitch: number; heading: number }
  ): void;
  readView?: () => AuroraView;
  dismissWelcome(): void;
  announce(message: string): void;
}

const SPOT_DISTANCE = 1.55;

let hostRef: AuroraHost | null = null;
let glow: AuroraGlow | null = null;
let panel: AuroraPanel | null = null;
let live: AuroraForecast | null = null;
let preview = false;
let open = false;
let frame = 0;
let button: HTMLButtonElement | null = null;
let uiReady: Promise<void> | undefined;
let savedView: AuroraView | null = null;
let nearby: NearbyPlace | null = null;
let restoreOnClose = true;
let watchingLeave = false;
let searchActive = false;
let viewWhenSearchOpened: AuroraView | null = null;
let searchCheck = 0;
let buildForecast: typeof import("./forecast").buildForecast | undefined;
let loadAuroraForecast: typeof import("./load").loadAuroraForecast | undefined;

function wantedFromUrl(): boolean {
  const params = new URLSearchParams(window.location.search);
  if (params.get("aurora") === "1") return true;
  return window.location.hash.includes("aurora");
}

function phoneLayout(): boolean {
  return window.matchMedia("(max-width: 540px)").matches;
}

function wireButton(): void {
  if (button) return;
  button =
    document.querySelector<HTMLButtonElement>("#northern-lights-open") ??
    document.createElement("button");
  button.type = "button";
  button.id = "northern-lights-open";
  button.classList.add("northern-lights-open");
  if (!button.textContent) button.textContent = "Northern Lights";
  button.setAttribute("aria-label", "Northern Lights, where they are tonight");
  if (!button.hasAttribute("aria-pressed")) {
    button.setAttribute("aria-pressed", "false");
  }
  button.addEventListener("click", () => {
    if (open) closeAurora();
    else void openAurora();
  });
  if (!button.isConnected) document.getElementById("app")?.append(button);
}

function captureView(): void {
  const view = hostRef?.readView?.();
  if (!view) {
    savedView = null;
    nearby = null;
    return;
  }
  savedView = view;
  nearby = {
    lat: view.lat,
    lon: view.lon,
  };
}

function restoreView(): void {
  if (!savedView || !hostRef) return;
  hostRef.flyTo(savedView.lat, savedView.lon, savedView.distance, {
    pitch: savedView.pitch,
    heading: savedView.heading,
  });
}

function ensureUi(): Promise<void> {
  uiReady ??= Promise.all([
    import("./glow"),
    import("./panel"),
    import("./forecast"),
    import("./load"),
    import("../ui/comparePlacesBridge"),
    import("../ui/experienceExclusive"),
  ]).then(([glowMod, panelMod, forecastMod, loadMod]) => {
    if (!hostRef) return;
    buildForecast = forecastMod.buildForecast;
    loadAuroraForecast = loadMod.loadAuroraForecast;
    glow ??= glowMod.mountAuroraGlow(hostRef.scene);
    panel ??= panelMod.mountAuroraPanel({
      onClose: () => closeAurora(),
      onPreview: (on) => {
        preview = on;
        paint();
      },
      onFly: (lat, lon, name) => {
        hostRef?.flyTo(lat, lon, SPOT_DISTANCE, auroraSpotGaze(phoneLayout()));
        hostRef?.announce(`Flying to ${name}`);
      },
      onRetry: () => {
        void refresh();
      },
    });
    wireButton();
  });
  return uiReady;
}

function paint(): void {
  if (!live || !glow || !panel || !buildForecast) return;
  const shown = buildForecast({
    kp: live.kp,
    source: live.source,
    observedAt: live.observedAt,
    previewStorm: preview,
    nearby,
  });
  glow.setActivity(shown.tonightKnown ? shown.displayKp : live.kp);
  panel.render(shown, preview);
}

function tick(now: number): void {
  if (!open) return;
  glow?.tick(now);
  frame = window.requestAnimationFrame(tick);
}

async function refresh(): Promise<void> {
  panel?.setLoading(true);
  if (!loadAuroraForecast) return;
  live = await loadAuroraForecast();
  paint();
}

function lonDelta(a: number, b: number): number {
  return Math.abs(((a - b + 540) % 360) - 180);
}

function viewMoved(before: AuroraView, now: AuroraView): boolean {
  return (
    Math.abs(before.lat - now.lat) > 1.2 ||
    lonDelta(before.lon, now.lon) > 1.2 ||
    Math.abs(before.distance - now.distance) > 0.15
  );
}

function closeIfSearchFlew(): void {
  const before = viewWhenSearchOpened;
  viewWhenSearchOpened = null;
  if (!open || !before) return;
  let tries = 0;
  const check = (): void => {
    if (!open) return;
    const now = hostRef?.readView?.();
    if (now && viewMoved(before, now)) {
      closeAurora({ restore: false });
      return;
    }
    tries += 1;
    if (tries < 10) searchCheck = window.setTimeout(check, 200);
  };
  window.clearTimeout(searchCheck);
  searchCheck = window.setTimeout(check, 120);
}

function watchLeaving(): void {
  if (watchingLeave) return;
  watchingLeave = true;
  const observer = new MutationObserver(() => {
    if (!open) return;
    const searchOpen = document.body.classList.contains("search-open");
    if (searchOpen) {
      if (!searchActive) {
        searchActive = true;
        viewWhenSearchOpened = hostRef?.readView?.() ?? savedView;
      }
      return;
    }
    if (searchActive) {
      searchActive = false;
      closeIfSearchFlew();
    }
  });
  observer.observe(document.body, {
    attributes: true,
    attributeFilter: ["class"],
  });
  window.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !open) return;
    if (document.body.classList.contains("search-open")) return;
    const active = document.activeElement;
    if (active instanceof HTMLElement && active.closest(".search")) return;
    closeAurora();
  });
}

export async function openAurora(): Promise<void> {
  if (!hostRef) return;
  await ensureUi();
  const [{ dismissComparePlaces }, { claimExperience, registerExperience }] =
    await Promise.all([
      import("../ui/comparePlacesBridge"),
      import("../ui/experienceExclusive"),
    ]);
  registerExperience("lights", () => closeAurora({ restore: false }));
  claimExperience("lights");
  dismissComparePlaces();
  if (!open) captureView();
  open = true;
  preview = false;
  restoreOnClose = true;
  document.body.classList.add("aurora-open");
  hostRef.dismissWelcome();
  button?.setAttribute("aria-pressed", "true");
  glow?.setVisible(true);
  panel?.show();
  const shot = auroraOpenView(phoneLayout());
  hostRef.flyTo(shot.lat, shot.lon, shot.distance, auroraOpenGaze(shot));
  hostRef.announce("Northern Lights tonight");
  window.cancelAnimationFrame(frame);
  frame = window.requestAnimationFrame(tick);
  if (!live) {
    glow?.setActivity(2);
    panel?.setLoading(true);
  }
  await refresh();
}

export function closeAurora(options?: { restore?: boolean }): void {
  if (!open && !document.body.classList.contains("aurora-open")) {
    restoreOnClose = true;
    return;
  }
  const shouldRestore = options?.restore ?? restoreOnClose;
  open = false;
  preview = false;
  document.body.classList.remove("aurora-open");
  button?.setAttribute("aria-pressed", "false");
  glow?.setVisible(false);
  panel?.hide();
  window.cancelAnimationFrame(frame);
  if (shouldRestore) restoreView();
  savedView = null;
  nearby = null;
  restoreOnClose = true;
}

export function mountAuroraView(host: AuroraHost): void {
  hostRef = host;
  wireButton();
  watchLeaving();
  window.addEventListener("aurora-open", () => {
    void openAurora();
  });
  if (wantedFromUrl() || document.documentElement.dataset.aurora === "open") {
    void openAurora();
  }
}

export function requestAuroraView(): void {
  window.dispatchEvent(new Event("aurora-open"));
}
