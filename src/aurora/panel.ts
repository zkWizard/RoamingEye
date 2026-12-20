/**
 * Compact viewing panel for the Northern Lights view.
 */

import { PREVIEW_NOTE } from "./copy";
import type { AuroraForecast } from "./forecast";

export interface AuroraPanelHandlers {
  onClose(): void;
  onPreview(preview: boolean): void;
  onFly(lat: number, lon: number, name: string): void;
}

export interface AuroraPanel {
  root: HTMLElement;
  show(): void;
  hide(): void;
  setLoading(loading: boolean): void;
  render(forecast: AuroraForecast, preview: boolean): void;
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
    const rating = forecast?.ratingLine ?? "Checking tonight";
    const summary =
      forecast?.summary ??
      "Looking up tonight's sky. The glow will appear in a moment.";
    const solar = forecast?.solar ?? "";
    const best = forecast?.bestTime ?? "Best after 10 PM local time";
    const spots = forecast?.spots ?? [];
    root.innerHTML = `
      <div class="aurora-panel__head">
        <div>
          <p class="aurora-panel__kicker">Live aurora forecast</p>
          <h2 class="aurora-panel__title">Northern Lights</h2>
        </div>
        <button type="button" class="aurora-panel__close" aria-label="Close Northern Lights">Close</button>
      </div>
      <p class="aurora-panel__rating">${rating}</p>
      <p class="aurora-panel__summary">${summary}</p>
      <p class="aurora-panel__meta">${best}</p>
      ${solar ? `<p class="aurora-panel__meta aurora-panel__solar">${solar}</p>` : ""}
      ${preview ? `<p class="aurora-panel__preview-note">${PREVIEW_NOTE}</p>` : ""}
      <div class="aurora-panel__toggle" role="group" aria-label="Tonight or a strong storm">
        <button type="button" class="aurora-panel__mode" data-preview="false" aria-pressed="${preview ? "false" : "true"}">Tonight</button>
        <button type="button" class="aurora-panel__mode" data-preview="true" aria-pressed="${preview ? "true" : "false"}">Strong storm preview</button>
      </div>
      <ul class="aurora-panel__spots">
        ${spots
          .map(
            (row) => `
          <li class="aurora-panel__spot">
            <div>
              <p class="aurora-panel__place">${row.spot.name}</p>
              <p class="aurora-panel__chance">${row.line}, ${row.spot.region}</p>
            </div>
            <button type="button" class="aurora-panel__fly" data-lat="${row.spot.lat}" data-lon="${row.spot.lon}" data-name="${row.spot.name}">Fly there</button>
          </li>`
          )
          .join("")}
      </ul>
      ${loading ? `<p class="aurora-panel__meta">Updating the live sky…</p>` : ""}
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
