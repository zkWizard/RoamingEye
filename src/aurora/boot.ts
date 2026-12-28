/**
 * Northern Lights view. The button wires after the first picture, and
 * the panel, glow, and forecast load on the first open.
 */

import type { Scene } from "three";
import type { AuroraForecast, NearbyPlace } from "./forecast";
import { auroraOpenGaze, auroraOpenView, auroraSpotGaze } from "./frame";
import type { AuroraGlow } from "./glow";
import { nearbyPlaceFromView } from "./nearby";
import type { AuroraPanel } from "./panel";

export interface AuroraView {
  lat: number;
  lon: number;
  distance: number;
  pitch: number;
  heading: number;
  placeName?: string | null;
  placeLat?: number;
  placeLon?: number;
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
  namePlace?: (lat: number, lon: number) => string | null;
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
let visitorMoved = false;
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
  nearby = nearbyPlaceFromView(view);
}

function fillNearbyName(): void {
  const view = savedView;
  if (!view || !hostRef?.namePlace) return;
  let tries = 0;
  const check = (): void => {
    if (!open || nearby || savedView !== view) return;
    const lat = view.placeLat ?? view.lat;
    const lon = view.placeLon ?? view.lon;
    const placeName = hostRef?.namePlace?.(lat, lon) ?? null;
    nearby = nearbyPlaceFromView({ ...view, placeName });
    if (nearby) {
      paint();
      return;
    }
    tries += 1;
    if (tries < 8) window.setTimeout(check, 250);
  };
  window.setTimeout(check, 200);
}

function restoreView(): void {
  if (!savedView || !hostRef) return;
  hostRef.flyTo(savedView.lat, savedView.lon, savedView.distance, {
    pitch: savedView.pitch,
    heading: savedView.heading,
  });
}

function markVisitorMoved(): void {
  if (!open) return;
  visitorMoved = true;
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
        markVisitorMoved();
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

function nearOpenView(): boolean {
  const now = hostRef?.readView?.();
  if (!now) return false;
  const shot = auroraOpenView(phoneLayout());
  return (
    Math.abs(now.lat - shot.lat) <= 0.8 &&
    lonDelta(now.lon, shot.lon) <= 0.8 &&
    Math.abs(now.distance - shot.distance) <= 0.12 &&
    Math.abs(now.pitch - shot.pitch) <= 3
  );
}

function visitorLeftOpenView(): boolean {
  if (!visitorMoved) return false;
  return !nearOpenView();
}

function visibleNode(selector: string): boolean {
  const node = document.querySelector(selector);
  if (!(node instanceof HTMLElement) || node.hidden) return false;
  const style = window.getComputedStyle(node);
  if (style.display === "none" || style.visibility === "hidden") return false;
  const box = node.getBoundingClientRect();
  return box.width > 0 && box.height > 0;
}

function escapeBlocked(): boolean {
  if (document.body.classList.contains("search-open")) return true;
  if (document.body.classList.contains("is-discover-open")) return true;
  if (document.querySelector(".actions__menu:not([hidden])")) return true;
  if (document.querySelector(".search.is-open")) return true;
  if (visibleNode("#discover-panel")) return true;
  if (visibleNode("#happening-now-drawer")) return true;
  if (visibleNode("#happening-now-detail")) return true;
  if (visibleNode("#guided-tours")) return true;
  if (visibleNode(".share-sheet.is-open")) return true;
  if (visibleNode(".shortcuts.is-open")) return true;
  if (visibleNode(".providers.is-open")) return true;
  if (visibleNode(".measure-card")) return true;
  if (document.getElementById("app")?.classList.contains("is-draw-card")) {
    return true;
  }
  const dialogs = document.querySelectorAll('[role="dialog"]');
  for (const node of dialogs) {
    if (!(node instanceof HTMLElement)) continue;
    if (node.id === "aurora-panel" || node.id === "probe-panel") continue;
    if (node.hidden || node.getAttribute("aria-hidden") === "true") continue;
    const style = window.getComputedStyle(node);
    if (style.display === "none" || style.visibility === "hidden") continue;
    if (node.getBoundingClientRect().width < 1) continue;
    return true;
  }
  return false;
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
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape" || !open) return;
      if (escapeBlocked()) return;
      const active = document.activeElement;
      if (active instanceof HTMLElement && active.closest(".search")) return;
      closeAurora();
    },
    true
  );
  let dragFrom: { x: number; y: number } | null = null;
  const onGlobePointerDown = (event: Event): void => {
    if (!open) return;
    const pointer = event as PointerEvent;
    const target = event.target;
    if (!(target instanceof Element) || !target.closest("canvas")) {
      dragFrom = null;
      return;
    }
    dragFrom = { x: pointer.clientX, y: pointer.clientY };
  };
  const onGlobePointerMove = (event: Event): void => {
    if (!open || !dragFrom) return;
    const pointer = event as PointerEvent;
    const dx = pointer.clientX - dragFrom.x;
    const dy = pointer.clientY - dragFrom.y;
    if (dx * dx + dy * dy < 16) return;
    markVisitorMoved();
    dragFrom = null;
  };
  const onGlobePointerUp = (): void => {
    dragFrom = null;
  };
  const onGlobeWheel = (event: Event): void => {
    if (!open) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (!target.closest("canvas")) return;
    markVisitorMoved();
  };
  window.addEventListener("pointerdown", onGlobePointerDown, true);
  window.addEventListener("pointermove", onGlobePointerMove, true);
  window.addEventListener("pointerup", onGlobePointerUp, true);
  window.addEventListener("wheel", onGlobeWheel, {
    capture: true,
    passive: true,
  });
  window.addEventListener("keydown", (event) => {
    if (!open) return;
    if (
      event.key !== "ArrowLeft" &&
      event.key !== "ArrowRight" &&
      event.key !== "ArrowUp" &&
      event.key !== "ArrowDown" &&
      event.key !== "+" &&
      event.key !== "-" &&
      event.key !== "="
    ) {
      return;
    }
    if (document.activeElement instanceof HTMLCanvasElement) {
      markVisitorMoved();
    }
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
  if (!nearby) fillNearbyName();
  preview = false;
  visitorMoved = false;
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
    return;
  }
  const shouldRestore = options?.restore ?? !visitorLeftOpenView();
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
  visitorMoved = false;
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
