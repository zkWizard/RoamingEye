import type { Scene } from "three";
import type { LatLng } from "../lib/geo";
import { summarizeMeasure } from "../lib/measure";
import { MEASURE_ROUTES, type MeasureRoute } from "../lib/measureRoutes";
import { dismissComparePlaces } from "../ui/comparePlacesBridge";
import { dismissMonthCompare } from "../ui/monthCompareBridge";
import { claimExperience, registerExperience } from "../ui/experienceExclusive";
import { MeasureArc } from "./arc";
import { clearMeasureCardPlace, placeMeasureCard } from "./layout";

export interface MeasureHost {
  canvas: HTMLCanvasElement;
  scene: Scene;
  pick: (ndcX: number, ndcY: number) => { place: LatLng } | null;
  flyTo: (lat: number, lon: number, distance: number) => void;
  announce: (message: string) => void;
}

const INSTRUCTION = "Tap two spots on the globe, or try a route:";
const NEXT_SPOT = "Tap another spot on the globe";
const ROUTE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="5.5" cy="16.5" r="2.1"/><circle cx="18.5" cy="7.5" r="2.1"/><path d="M7.4 15.1c2.4-4.8 6.4-7.2 9.2-7.4"/></svg>`;

/**
 * Everyday Measure mode: tap places, draw the path, and read the trip.
 */
export class MeasureTool {
  private readonly arc = new MeasureArc();
  private readonly root: HTMLElement;
  private readonly card: HTMLElement;
  private readonly lead: HTMLElement;
  private readonly routes: HTMLElement;
  private readonly result: HTMLElement;
  private readonly routeName: HTMLElement;
  private readonly distanceEl: HTMLElement;
  private readonly flightEl: HTMLElement;
  private readonly zoneEl: HTMLElement;
  private readonly undoBtn: HTMLButtonElement;
  private readonly clearBtn: HTMLButtonElement;
  private stops: LatLng[] = [];
  private routeTitle: string | null = null;
  private active = false;
  private down: { x: number; y: number } | null = null;
  private dragged = false;
  private placeFrame = 0;

  constructor(private readonly host: MeasureHost) {
    host.scene.add(this.arc.object);
    this.root = document.createElement("div");
    this.root.className = "measure-ui";
    this.root.hidden = true;

    this.card = document.createElement("div");
    this.card.className = "measure-card";
    this.card.setAttribute("role", "dialog");
    this.card.setAttribute("aria-modal", "false");
    this.card.setAttribute("aria-labelledby", "measure-card-title");

    const title = document.createElement("h2");
    title.id = "measure-card-title";
    title.className = "measure-card__title";
    title.textContent = "Measure";

    this.lead = document.createElement("p");
    this.lead.className = "measure-card__lead";
    this.lead.setAttribute("role", "status");
    this.lead.textContent = INSTRUCTION;

    this.routes = document.createElement("div");
    this.routes.className = "measure-card__routes";
    this.routes.setAttribute("role", "group");
    this.routes.setAttribute("aria-label", "Sample routes");
    for (const route of MEASURE_ROUTES) {
      this.routes.append(routeButton(route, () => this.chooseRoute(route)));
    }

    this.result = document.createElement("div");
    this.result.className = "measure-card__result";
    this.result.hidden = true;
    this.routeName = document.createElement("p");
    this.routeName.className = "measure-card__route-name";
    this.routeName.hidden = true;
    this.distanceEl = document.createElement("p");
    this.distanceEl.className = "measure-card__distance";
    this.flightEl = document.createElement("p");
    this.flightEl.className = "measure-card__flight";
    this.zoneEl = document.createElement("p");
    this.zoneEl.className = "measure-card__zone";
    this.result.append(
      this.routeName,
      this.distanceEl,
      this.flightEl,
      this.zoneEl
    );

    const actions = document.createElement("div");
    actions.className = "measure-card__actions";
    this.undoBtn = actionButton("Undo last", () => this.undo());
    this.clearBtn = actionButton("Clear", () => this.clearStops());
    actions.append(
      this.undoBtn,
      this.clearBtn,
      actionButton("Close", () => this.exit())
    );

    this.card.append(title, this.lead, this.routes, this.result, actions);
    this.root.append(this.card);
    document.getElementById("app")?.append(this.root);

    host.canvas.addEventListener("pointerdown", (event) => this.onDown(event), {
      capture: true,
    });
    host.canvas.addEventListener("pointermove", (event) => this.onMove(event), {
      capture: true,
    });
    host.canvas.addEventListener("pointerup", (event) => this.onUp(event), {
      capture: true,
    });
    host.canvas.addEventListener(
      "keydown",
      (event) => this.onCanvasKey(event),
      {
        capture: true,
      }
    );
    document.addEventListener("keydown", (event) => this.onDocKey(event));
    window.addEventListener("resize", () => this.schedulePlace());
  }

  isActive(): boolean {
    return this.active;
  }

  enter(): void {
    registerExperience("measure", () => this.exit());
    claimExperience("measure");
    dismissComparePlaces();
    dismissMonthCompare();
    this.active = true;
    this.root.hidden = false;
    this.syncButton(true);
    this.paint();
    this.host.announce(INSTRUCTION);
    this.host.canvas.focus();
  }

  exit(): void {
    if (!this.active) return;
    this.active = false;
    this.stops = [];
    this.routeTitle = null;
    this.arc.clear();
    this.root.hidden = true;
    this.root.style.maxHeight = "";
    clearMeasureCardPlace();
    this.syncButton(false);
    this.host.announce("Measure closed.");
  }

  setStops(
    stops: readonly LatLng[],
    frame = false,
    title: string | null = null
  ): void {
    this.stops = stops.map((stop) => ({ lat: stop.lat, lon: stop.lon }));
    this.routeTitle = title;
    this.enter();
    this.paint();
    if (frame && this.stops.length >= 2) this.frameStops();
  }

  private chooseRoute(route: MeasureRoute): void {
    this.setStops([route.from, route.to], true, route.title);
    const summary = summarizeMeasure(this.stops);
    if (summary) {
      this.host.announce(
        `${route.title}. ${summary.distanceCopy}. ${summary.flightCopy}.`
      );
    }
  }

  private undo(): void {
    if (this.stops.length === 0) return;
    this.stops.pop();
    this.routeTitle = null;
    this.paint();
    if (this.stops.length >= 2) this.frameStops();
  }

  private clearStops(): void {
    this.stops = [];
    this.routeTitle = null;
    this.paint();
    this.host.announce(INSTRUCTION);
  }

  private addStop(place: LatLng): void {
    this.stops.push({ lat: place.lat, lon: place.lon });
    this.routeTitle = null;
    this.paint();
    const summary = summarizeMeasure(this.stops);
    if (summary) {
      this.frameStops();
      this.host.announce(`${summary.distanceCopy}. ${summary.flightCopy}.`);
    }
  }

  private frameStops(): void {
    void import("../lib/measure").then(({ measureFrame }) => {
      if (!this.active || this.stops.length < 2) return;
      const narrow = window.innerWidth <= 540;
      const aim = measureFrame(this.stops, narrow);
      this.host.flyTo(aim.lat, aim.lon, aim.distance);
    });
  }

  private paint(): void {
    this.arc.setStops(this.stops);
    const summary = summarizeMeasure(this.stops);
    const waiting = this.stops.length < 2;
    this.lead.hidden = !waiting;
    this.lead.textContent = this.stops.length === 1 ? NEXT_SPOT : INSTRUCTION;
    this.routes.hidden = !waiting;
    this.undoBtn.hidden = this.stops.length === 0;
    this.clearBtn.hidden = this.stops.length === 0;
    if (!summary) {
      this.result.hidden = true;
      this.routeName.hidden = true;
      this.routeName.textContent = "";
      this.schedulePlace();
      return;
    }
    this.result.hidden = false;
    if (this.routeTitle) {
      this.routeName.hidden = false;
      this.routeName.textContent = this.routeTitle;
    } else {
      this.routeName.hidden = true;
      this.routeName.textContent = "";
    }
    this.distanceEl.textContent = summary.distanceCopy;
    this.flightEl.textContent = summary.flightCopy;
    if (summary.timezoneCopy) {
      this.zoneEl.hidden = false;
      this.zoneEl.textContent = summary.timezoneCopy;
    } else {
      this.zoneEl.hidden = true;
      this.zoneEl.textContent = "";
    }
    this.schedulePlace();
  }

  private schedulePlace(): void {
    if (!this.active) return;
    if (this.placeFrame) cancelAnimationFrame(this.placeFrame);
    this.placeFrame = requestAnimationFrame(() => {
      this.placeFrame = 0;
      placeMeasureCard(this.root);
    });
  }

  private chromeBusy(): boolean {
    return (
      document.documentElement.dataset.cinema === "1" ||
      document.getElementById("app")?.classList.contains("is-guess-where") ===
        true
    );
  }

  private onDown(event: PointerEvent): void {
    if (!this.active || this.chromeBusy() || event.button !== 0) return;
    this.down = { x: event.clientX, y: event.clientY };
    this.dragged = false;
  }

  private onMove(event: PointerEvent): void {
    if (!this.active || this.chromeBusy() || !this.down) return;
    if (
      Math.hypot(event.clientX - this.down.x, event.clientY - this.down.y) > 8
    ) {
      this.dragged = true;
    }
  }

  private onUp(event: PointerEvent): void {
    if (!this.active || this.chromeBusy()) return;
    const start = this.down;
    const moved = this.dragged;
    this.down = null;
    if (!start || moved || event.button !== 0) return;
    const rect = this.host.canvas.getBoundingClientRect();
    const hit = this.host.pick(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    );
    if (!hit) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    this.addStop(hit.place);
  }

  private onCanvasKey(event: KeyboardEvent): void {
    if (!this.active || this.chromeBusy()) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const hit = this.host.pick(0, 0);
    if (!hit) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    this.addStop(hit.place);
  }

  private onDocKey(event: KeyboardEvent): void {
    if (!this.active || this.chromeBusy() || event.key !== "Escape") return;
    event.preventDefault();
    this.exit();
  }

  private syncButton(on: boolean): void {
    const button = document.querySelector<HTMLButtonElement>(".measure-button");
    button?.setAttribute("aria-pressed", String(on));
  }
}

function actionButton(
  label: string,
  onClick: () => void,
  extraClass = ""
): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = extraClass
    ? `measure-card__button ${extraClass}`
    : "measure-card__button";
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

function routeButton(
  route: MeasureRoute,
  onClick: () => void
): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "measure-card__route";
  button.dataset.route = route.id;
  button.innerHTML = `<span class="measure-card__route-icon">${ROUTE_ICON}</span><span class="measure-card__route-label">${route.title}</span>`;
  button.addEventListener("click", onClick);
  return button;
}
