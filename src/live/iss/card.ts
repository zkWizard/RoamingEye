import { astronautCardModel, type AstronautCardInput } from "./cardModel";

/**
 * Compact Astronaut View card. Words stay everyday, and the three
 * actions stay on one row on a phone.
 */
export class AstronautCard {
  readonly root: HTMLElement;
  onFollow: (() => void) | null = null;
  onSnap: (() => void) | null = null;
  onClose: (() => void) | null = null;
  private readonly whereEl: HTMLElement;
  private readonly speedEl: HTMLElement;
  private readonly altEl: HTMLElement;
  private readonly lightEl: HTMLElement;
  private readonly noteEl: HTMLElement;
  private readonly followBtn: HTMLButtonElement;

  constructor(parent: HTMLElement = document.body) {
    const root = document.createElement("aside");
    root.className = "astronaut-card";
    root.hidden = true;
    root.setAttribute("aria-live", "polite");
    root.setAttribute("aria-label", "Astronaut View");

    const head = document.createElement("div");
    head.className = "astronaut-card__head";
    const title = document.createElement("h2");
    title.className = "astronaut-card__title";
    title.textContent = "Astronaut View";
    head.append(title);

    this.whereEl = document.createElement("p");
    this.whereEl.className = "astronaut-card__where";

    const facts = document.createElement("dl");
    facts.className = "astronaut-card__facts";
    this.speedEl = addFact(facts, "Speed");
    this.altEl = addFact(facts, "Altitude");
    this.lightEl = addFact(facts, "Light");

    this.noteEl = document.createElement("p");
    this.noteEl.className = "astronaut-card__note";
    this.noteEl.hidden = true;

    const actions = document.createElement("div");
    actions.className = "astronaut-card__actions";
    this.followBtn = document.createElement("button");
    this.followBtn.type = "button";
    this.followBtn.className = "astronaut-card__follow";
    this.followBtn.addEventListener("click", () => this.onFollow?.());
    const snap = document.createElement("button");
    snap.type = "button";
    snap.className = "astronaut-card__snap";
    snap.textContent = "Snap to ISS";
    snap.addEventListener("click", () => this.onSnap?.());
    const close = document.createElement("button");
    close.type = "button";
    close.className = "astronaut-card__close";
    close.textContent = "Close";
    close.addEventListener("click", () => this.onClose?.());
    actions.append(this.followBtn, snap, close);

    root.append(head, this.whereEl, facts, this.noteEl, actions);
    parent.append(root);
    this.root = root;
  }

  show(input: AstronautCardInput): void {
    const model = astronautCardModel(input);
    this.whereEl.textContent = model.where;
    this.speedEl.textContent = model.speed;
    this.altEl.textContent = model.altitude;
    this.lightEl.textContent = model.light;
    this.followBtn.textContent = model.followLabel;
    this.followBtn.setAttribute("aria-pressed", String(model.followPressed));
    this.noteEl.textContent = model.note;
    this.noteEl.hidden = model.note.length === 0;
    this.root.hidden = false;
  }

  hide(): void {
    this.root.hidden = true;
  }
}

function addFact(list: HTMLElement, label: string): HTMLElement {
  const row = document.createElement("div");
  const dt = document.createElement("dt");
  dt.textContent = label;
  const dd = document.createElement("dd");
  row.append(dt, dd);
  list.append(row);
  return dd;
}
