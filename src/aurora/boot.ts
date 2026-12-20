/**
 * Northern Lights view. The button, panel, and glow load after the
 * first picture so the first script stays small.
 */

import type { Scene } from "three";
import { dismissComparePlaces } from "../ui/comparePlacesBridge";
import { claimExperience, registerExperience } from "../ui/experienceExclusive";
import { buildForecast, type AuroraForecast } from "./forecast";
import { mountAuroraGlow, type AuroraGlow } from "./glow";
import { loadAuroraForecast } from "./load";
import { mountAuroraPanel, type AuroraPanel } from "./panel";

export interface AuroraHost {
  scene: Scene;
  flyTo(lat: number, lon: number, distance: number): void;
  dismissWelcome(): void;
  announce(message: string): void;
}

const OPEN_VIEW = { lat: 72, lon: 18, distance: 1.85 };
const SPOT_DISTANCE = 1.55;

let hostRef: AuroraHost | null = null;
let glow: AuroraGlow | null = null;
let panel: AuroraPanel | null = null;
let live: AuroraForecast | null = null;
let preview = false;
let open = false;
let frame = 0;
let button: HTMLButtonElement | null = null;

function wantedFromUrl(): boolean {
  const params = new URLSearchParams(window.location.search);
  if (params.get("aurora") === "1") return true;
  return window.location.hash.includes("aurora");
}

function ensureUi(): void {
  if (!hostRef) return;
  glow ??= mountAuroraGlow(hostRef.scene);
  panel ??= mountAuroraPanel({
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
  if (!button) {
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
}

function paint(): void {
  if (!live || !glow || !panel) return;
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
  live = await loadAuroraForecast();
  paint();
}

export async function openAurora(): Promise<void> {
  if (!hostRef) return;
  registerExperience("lights", closeAurora);
  claimExperience("lights");
  dismissComparePlaces();
  ensureUi();
  open = true;
  preview = false;
  document.body.classList.add("aurora-open");
  hostRef.dismissWelcome();
  button?.setAttribute("aria-pressed", "true");
  glow?.setVisible(true);
  panel?.show();
  hostRef.flyTo(OPEN_VIEW.lat, OPEN_VIEW.lon, OPEN_VIEW.distance);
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
  ensureUi();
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
