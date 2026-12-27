/**
 * Compact viewing panel for the Northern Lights view.
 */

import { nearbyChanceLine } from "./copy";
import type { AuroraForecast } from "./forecast";

export interface AuroraPanelHandlers {
  onClose(): void;
  onPreview(preview: boolean): void;
  onFly(lat: number, lon: number, name: string): void;
  onRetry(): void;
}

export interface AuroraPanel {
  root: HTMLElement;
  show(): void;
  hide(): void;
  setLoading(loading: boolean): void;
  render(forecast: AuroraForecast, preview: boolean): void;
}

function chanceClass(chance: string | null): string {
  if (chance === "Strong chance") return "is-strong";
  if (chance === "Good chance") return "is-good";
  if (chance === "Fair chance") return "is-fair";
  if (chance === "Unlikely") return "is-unlikely";
  return "is-unknown";
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function mountAuroraPanel(handlers: AuroraPanelHandlers): AuroraPanel {
  const root = document.createElement("aside");
  root.id = "aurora-panel";
  root.className = "aurora-panel";
  root.hidden = true;
  root.setAttribute("aria-label", "Northern Lights tonight");
  document.getElementById("app")?.append(root);

  const paint = (
    forecast: AuroraForecast | null,
    preview: boolean,
    loading: boolean
  ): void => {
    const kicker = forecast?.kicker ?? "Tonight";
    const rating = forecast?.ratingLine ?? "Checking tonight";
    const summary =
      forecast?.summary ??
      "Looking up tonight's sky. The glow will appear in a moment.";
    const nearby = forecast?.nearbyLine ?? "";
    const nearbyName = forecast?.nearbyName ?? "";
    const nearbyChance = forecast?.nearbyChance ?? null;
    const solar = forecast?.solar ?? "";
    const best =
      forecast?.bestTime ?? "Look after dark. Best after 10 PM local time.";
    const spots = forecast?.spots ?? [];
    const unknown = forecast ? !forecast.tonightKnown : false;
    root.classList.toggle("is-unknown", unknown);
    root.classList.toggle("is-preview", preview);
    root.innerHTML = `
      <div class="aurora-panel__head">
        <div>
          <p class="aurora-panel__kicker">${kicker}</p>
          <h2 class="aurora-panel__title">Northern Lights</h2>
        </div>
        <button type="button" class="aurora-panel__close" aria-label="Close Northern Lights">Close</button>
      </div>
      <p class="aurora-panel__rating">${rating}</p>
      ${
        nearby
          ? `<p class="aurora-panel__nearby ${chanceClass(nearbyChance)}"><span class="aurora-panel__nearby-label">${escapeHtml(nearbyName)}</span><span class="aurora-panel__nearby-chance">${nearbyChanceLine(nearbyChance, preview)}</span></p>`
          : ""
      }
      <p class="aurora-panel__summary">${summary}</p>
      <p class="aurora-panel__meta aurora-panel__when">${best}</p>
      ${solar && !unknown ? `<p class="aurora-panel__meta aurora-panel__solar">${solar}</p>` : ""}
      <div class="aurora-panel__toggle" role="group" aria-label="Tonight or a strong night">
        <button type="button" class="aurora-panel__mode" data-preview="false" aria-pressed="${preview ? "false" : "true"}">Tonight</button>
        <button type="button" class="aurora-panel__mode" data-preview="true" aria-pressed="${preview ? "true" : "false"}">See a strong night</button>
        ${
          unknown
            ? `<button type="button" class="aurora-panel__retry">Try again</button>`
            : ""
        }
      </div>
      ${
        forecast
          ? `<p class="aurora-panel__spots-label">Places to try</p>
      <ul class="aurora-panel__spots">
        ${spots
          .map(
            (row) => `
          <li class="aurora-panel__spot">
            <div>
              <p class="aurora-panel__place">${row.spot.name}</p>
              <p class="aurora-panel__chance ${chanceClass(row.chance)}">${row.line}, ${row.spot.region}</p>
            </div>
            <button type="button" class="aurora-panel__fly" data-lat="${row.spot.lat}" data-lon="${row.spot.lon}" data-name="${row.spot.name}">Fly there</button>
          </li>`
          )
          .join("")}
      </ul>`
          : ""
      }
      ${loading ? `<p class="aurora-panel__meta">Updating tonight's sky...</p>` : ""}
    `;
  };

  let last: AuroraForecast | null = null;
  let previewOn = false;
  paint(null, false, true);

  root.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest(".aurora-panel__close")) {
      handlers.onClose();
      return;
    }
    if (target.closest(".aurora-panel__retry")) {
      handlers.onRetry();
      return;
    }
    const mode = target.closest<HTMLButtonElement>(".aurora-panel__mode");
    if (mode) {
      previewOn = mode.dataset.preview === "true";
      handlers.onPreview(previewOn);
      return;
    }
    const fly = target.closest<HTMLButtonElement>(".aurora-panel__fly");
    if (!fly) return;
    const lat = Number(fly.dataset.lat);
    const lon = Number(fly.dataset.lon);
    const name = fly.dataset.name ?? "this place";
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      handlers.onFly(lat, lon, name);
    }
  });

  return {
    root,
    show() {
      root.hidden = false;
    },
    hide() {
      root.hidden = true;
    },
    setLoading(loading: boolean) {
      paint(last, previewOn, loading);
    },
    render(forecast: AuroraForecast, preview: boolean) {
      last = forecast;
      previewOn = preview;
      paint(forecast, preview, false);
    },
  };
}
