import { loadPlaceCatalog, matchPlaces } from "../lib/search/catalog";
import { geocode } from "../lib/geocoding";
import { MeasureTool, type MeasureHost } from "./tool";

let host: MeasureHost | null = null;
let tool: MeasureTool | null = null;
let ready: Promise<MeasureTool> | undefined;
let resolveHost: ((value: MeasureHost) => void) | undefined;
const hostReady = new Promise<MeasureHost>((resolve) => {
  resolveHost = resolve;
});

const MEASURE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19 19 4"/><path d="M7.2 16.2 8.6 17.6"/><path d="M10.2 13.2 12.2 15.2"/><path d="M13.2 10.2 14.6 11.6"/><path d="M16.2 7.2 17.6 8.6"/></svg>`;

/** Mount the Measure button and keep one tool ready for search. */
export function bootMeasure(next: MeasureHost): void {
  host = next;
  resolveHost?.(next);
  mountButton();
  void ensureTool();
}

export function startMeasureSearch(from: string, to: string): Promise<boolean> {
  return ensureTool().then(async (measure) => {
    const a = await lookupPlace(from);
    const b = await lookupPlace(to);
    if (!a || !b) {
      measure.enter();
      host?.announce("Couldn't find both places. Click them on the globe.");
      return false;
    }
    measure.setStops([a, b], true);
    return true;
  });
}

function ensureTool(): Promise<MeasureTool> {
  ready ??= hostReady.then((readyHost) => {
    tool ??= new MeasureTool(readyHost);
    return tool;
  });
  return ready;
}

function mountButton(): void {
  const nav = document.getElementById("actions");
  if (!nav) return;
  let button = nav.querySelector<HTMLButtonElement>(".measure-button");
  if (!button) {
    const mount = document.createElement("div");
    mount.id = "measure";
    button = document.createElement("button");
    button.type = "button";
    button.className = "measure-button";
    button.setAttribute("aria-pressed", "false");
    button.title = "Measure distance and flight time";
    button.innerHTML = `<span class="measure-button__icon">${MEASURE_ICON}</span><span class="measure-button__label">Measure</span>`;
    mount.append(button);
    const draw = document.getElementById("draw");
    if (draw?.nextSibling) nav.insertBefore(mount, draw.nextSibling);
    else nav.append(mount);
  }
  if (button.dataset.wired === "1") return;
  button.dataset.wired = "1";
  button.addEventListener("click", () => {
    void ensureTool().then((measure) => {
      if (measure.isActive()) measure.exit();
      else measure.enter();
    });
  });
  document.getElementById("draw")?.addEventListener("click", () => {
    if (tool?.isActive()) tool.exit();
  });
}

async function lookupPlace(
  query: string
): Promise<{ lat: number; lon: number } | null> {
  const catalog = await loadPlaceCatalog();
  const lists = [
    catalog.cities,
    catalog.countries,
    catalog.states,
    catalog.volcanoes,
  ];
  let best: { lat: number; lon: number; score: number } | null = null;
  const groups = ["Cities", "Countries", "States", "Volcanoes"] as const;
  for (let i = 0; i < lists.length; i++) {
    const hits = matchPlaces(lists[i], query, groups[i], 1);
    const top = hits[0];
    if (top?.data.type === "place" && (!best || top.score > best.score)) {
      best = { lat: top.data.lat, lon: top.data.lon, score: top.score };
    }
  }
  if (best && best.score >= 400) return { lat: best.lat, lon: best.lon };
  try {
    const results = await geocode(query);
    const place = results[0];
    if (!place) return null;
    return { lat: place.lat, lon: place.lon };
  } catch {
    return null;
  }
}
