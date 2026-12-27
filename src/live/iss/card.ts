import { astronautCardModel, type AstronautCardInput } from "./cardModel";
import {
  CARD_TITLE,
  CLOSE_LABEL,
  RETRY_LABEL,
  SHARE_LABEL,
  SNAP_LABEL,
} from "./copy";

/**
 * Compact Space Station live card. Words stay everyday, and the
 * actions stay easy to tap on a phone.
 */
export class AstronautCard {
  readonly root: HTMLElement;
  readonly shareBtn: HTMLButtonElement;
  onFollow: (() => void) | null = null;
  onSnap: (() => void) | null = null;
  onShare: (() => void) | null = null;
  onRetry: (() => void) | null = null;
  onClose: (() => void) | null = null;
  private readonly whereEl: HTMLElement;
  private readonly speedEl: HTMLElement;
  private readonly altEl: HTMLElement;
  private readonly lightEl: HTMLElement;
  private readonly noteEl: HTMLElement;
  private readonly statusEl: HTMLElement;
  private readonly followBtn: HTMLButtonElement;
  private readonly retryBtn: HTMLButtonElement;

  constructor(parent: HTMLElement = document.body) {
    const root = document.createElement("aside");
    root.className = "astronaut-card";
    root.hidden = true;
    root.setAttribute("aria-live", "polite");
    root.setAttribute("aria-label", CARD_TITLE);

    const head = document.createElement("div");
    head.className = "astronaut-card__head";
    const title = document.createElement("h2");
    title.className = "astronaut-card__title";
    title.textContent = CARD_TITLE;
    head.append(title);

    this.whereEl = document.createElement("p");
    this.whereEl.className = "astronaut-card__where";

    const facts = document.createElement("dl");
    facts.className = "astronaut-card__facts";
    this.lightEl = addFact(facts, "Sky");
    this.altEl = addFact(facts, "Height");
    this.speedEl = addFact(facts, "Speed");

    this.noteEl = document.createElement("p");
    this.noteEl.className = "astronaut-card__note";

    this.statusEl = document.createElement("p");
    this.statusEl.className = "astronaut-card__status";
    this.statusEl.hidden = true;

    this.retryBtn = document.createElement("button");
    this.retryBtn.type = "button";
    this.retryBtn.className = "astronaut-card__retry";
    this.retryBtn.textContent = RETRY_LABEL;
    this.retryBtn.hidden = true;
    this.retryBtn.addEventListener("click", () => this.onRetry?.());

    const actions = document.createElement("div");
    actions.className = "astronaut-card__actions";
    this.followBtn = document.createElement("button");
    this.followBtn.type = "button";
    this.followBtn.className = "astronaut-card__follow";
    this.followBtn.addEventListener("click", () => this.onFollow?.());
    const snap = document.createElement("button");
    snap.type = "button";
    snap.className = "astronaut-card__snap";
    snap.textContent = SNAP_LABEL;
    snap.addEventListener("click", () => this.onSnap?.());
    this.shareBtn = document.createElement("button");
    this.shareBtn.type = "button";
    this.shareBtn.className = "astronaut-card__share";
    this.shareBtn.textContent = SHARE_LABEL;
    this.shareBtn.addEventListener("click", () => this.onShare?.());
    const close = document.createElement("button");
    close.type = "button";
    close.className = "astronaut-card__close";
    close.textContent = CLOSE_LABEL;
    close.addEventListener("click", () => this.onClose?.());
    actions.append(this.followBtn, snap, this.shareBtn, close);

    root.append(
      head,
      this.whereEl,
      facts,
      this.noteEl,
      this.statusEl,
      this.retryBtn,
      actions
    );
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
    this.noteEl.textContent = model.orbitNote;
    this.statusEl.textContent = model.statusNote;
    this.statusEl.hidden = model.statusNote.length === 0;
    this.retryBtn.hidden = !model.showRetry;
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
