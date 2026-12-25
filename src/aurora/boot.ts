/**
 * Northern Lights view. The button wires after the first picture, and
 * the panel, glow, and forecast load on the first open.
 */

import type { Scene } from "three";
import type { AuroraForecast } from "./forecast";
import { AURORA_OPEN_VIEW, auroraOpenGaze } from "./frame";
import type { AuroraGlow } from "./glow";
import type { AuroraPanel } from "./panel";

export interface AuroraHost {
  scene: Scene;
  flyTo(
    lat: number,
    lon: number,
    distance: number,
    gaze?: { pitch: number; heading: number }
  ): void;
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
let buildForecast: typeof import("./forecast").buildForecast | undefined;
let loadAuroraForecast: typeof import("./load").loadAuroraForecast | undefined;

function wantedFromUrl(): boolean {
  const params = new URLSearchParams(window.location.search);
  if (params.get("aurora") === "1") return true;
  return window.location.hash.includes("aurora");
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
  button.setAttribute("aria-label", "Northern Lights, live aurora forecast");
  if (!button.hasAttribute("aria-pressed")) {
    button.setAttribute("aria-pressed", "false");
  }
  button.addEventListener("click", () => {
    if (open) closeAurora();
    else void openAurora();
  });
  if (!button.isConnected) document.getElementById("app")?.append(button);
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
        hostRef?.flyTo(lat, lon, SPOT_DISTANCE);
        hostRef?.announce(`Flying to ${name}`);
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
  });
  glow.setActivity(shown.displayKp);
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

export async function openAurora(): Promise<void> {
  if (!hostRef) return;
  await ensureUi();
  const [{ dismissComparePlaces }, { claimExperience, registerExperience }] =
    await Promise.all([
      import("../ui/comparePlacesBridge"),
      import("../ui/experienceExclusive"),
    ]);
  registerExperience("lights", closeAurora);
  claimExperience("lights");
  dismissComparePlaces();
  open = true;
  preview = false;
  document.body.classList.add("aurora-open");
  hostRef.dismissWelcome();
  button?.setAttribute("aria-pressed", "true");
  glow?.setVisible(true);
  panel?.show();
  hostRef.flyTo(
    AURORA_OPEN_VIEW.lat,
    AURORA_OPEN_VIEW.lon,
    AURORA_OPEN_VIEW.distance,
    auroraOpenGaze()
  );
  hostRef.announce("Northern Lights view");
  window.cancelAnimationFrame(frame);
  frame = window.requestAnimationFrame(tick);
  if (!live) {
    glow?.setActivity(2);
    panel?.setLoading(true);
  }
  await refresh();
}

export function closeAurora(): void {
  open = false;
  preview = false;
  document.body.classList.remove("aurora-open");
  button?.setAttribute("aria-pressed", "false");
  glow?.setVisible(false);
  panel?.hide();
  window.cancelAnimationFrame(frame);
}

export function mountAuroraView(host: AuroraHost): void {
  hostRef = host;
  wireButton();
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
