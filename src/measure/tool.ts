import type { Scene } from "three";
import type { LatLng } from "../lib/geo";
import { summarizeMeasure } from "../lib/measure";
import { dismissComparePlaces } from "../ui/comparePlacesBridge";
import { claimExperience, registerExperience } from "../ui/experienceExclusive";
import { MeasureArc } from "./arc";

export interface MeasureHost {
  canvas: HTMLCanvasElement;
  scene: Scene;
  pick: (ndcX: number, ndcY: number) => { place: LatLng } | null;
  flyTo: (lat: number, lon: number, distance: number) => void;
  announce: (message: string) => void;
}

const INSTRUCTION = "Click two or more places on the globe to measure";

/**
 * Everyday Measure mode: tap places, draw the path, and read the trip.
 */
export class MeasureTool {
  private readonly arc = new MeasureArc();
  private readonly root: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly card: HTMLElement;
  private readonly distanceEl: HTMLElement;
  private readonly flightEl: HTMLElement;
  private readonly zoneEl: HTMLElement;
  private stops: LatLng[] = [];
  private active = false;
  private down: { x: number; y: number } | null = null;
  private dragged = false;

  constructor(private readonly host: MeasureHost) {
    host.scene.add(this.arc.object);
    this.root = document.createElement("div");
    this.root.className = "measure-ui";
    this.root.hidden = true;

    this.hint = document.createElement("p");
    this.hint.className = "measure-hint";
    this.hint.setAttribute("role", "status");
    this.hint.textContent = INSTRUCTION;

    this.card = document.createElement("div");
    this.card.className = "measure-card";
    this.card.hidden = true;
    this.card.setAttribute("role", "status");

    this.distanceEl = document.createElement("p");
    this.distanceEl.className = "measure-card__distance";
    this.flightEl = document.createElement("p");
    this.flightEl.className = "measure-card__flight";
    this.zoneEl = document.createElement("p");
    this.zoneEl.className = "measure-card__zone";

    const actions = document.createElement("div");
    actions.className = "measure-card__actions";
    actions.append(
      actionButton("Undo last", () => this.undo()),
      actionButton("Clear", () => this.clearStops()),
      actionButton("Done", () => this.exit())
    );
    this.card.append(this.distanceEl, this.flightEl, this.zoneEl, actions);
    this.root.append(this.hint, this.card);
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
  }

  isActive(): boolean {
    return this.active;
  }

  enter(): void {
    registerExperience("measure", () => this.exit());
    claimExperience("measure");
    dismissComparePlaces();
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
    this.arc.clear();
    this.root.hidden = true;
    this.card.hidden = true;
    this.syncButton(false);
    this.host.announce("Measure closed.");
  }

  setStops(stops: readonly LatLng[], frame = false): void {
    this.stops = stops.map((stop) => ({ lat: stop.lat, lon: stop.lon }));
    this.enter();
    this.paint();
    if (frame && this.stops.length >= 2) {
      void import("../lib/measure").then(({ measureFrame }) => {
        const narrow = window.innerWidth <= 540;
        const aim = measureFrame(this.stops, narrow);
        this.host.flyTo(aim.lat, aim.lon, aim.distance);
      });
    }
  }

  private undo(): void {
    if (this.stops.length === 0) return;
    this.stops.pop();
    this.paint();
  }

  private clearStops(): void {
    this.stops = [];
    this.paint();
  }

  private addStop(place: LatLng): void {
    this.stops.push({ lat: place.lat, lon: place.lon });
    this.paint();
    const summary = summarizeMeasure(this.stops);
    if (summary) {
      this.host.announce(`${summary.distanceCopy}. ${summary.flightCopy}.`);
    }
  }

  private paint(): void {
    this.arc.setStops(this.stops);
    const summary = summarizeMeasure(this.stops);
    if (!summary) {
      this.card.hidden = true;
      this.hint.hidden = false;
      this.hint.textContent =
        this.stops.length === 1
          ? "Click another place to measure"
          : INSTRUCTION;
      return;
    }
    this.hint.hidden = true;
    this.card.hidden = false;
    this.distanceEl.textContent = summary.distanceCopy;
    this.flightEl.textContent = summary.flightCopy;
    if (summary.timezoneCopy) {
      this.zoneEl.hidden = false;
      this.zoneEl.textContent = summary.timezoneCopy;
    } else {
      this.zoneEl.hidden = true;
      this.zoneEl.textContent = "";
    }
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

function actionButton(label: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "measure-card__button";
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}
