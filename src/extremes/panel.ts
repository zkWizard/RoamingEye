import { EXTREME_CATEGORIES, type EarthExtreme } from "./data";
import type { ExtremeFilter } from "./nav";

export interface ExtremePanelHandlers {
  onPick: (id: string) => void;
  onPrev: () => void;
  onNext: () => void;
  onRandom: () => void;
  onFilter: (filter: ExtremeFilter) => void;
  onClose: () => void;
}

/**
 * Showcase panel: category chips, the 16 stops, and the current record card
 * with Previous, Next, and Random.
 */
export class ExtremePanel {
  readonly root: HTMLElement;
  private readonly listEl: HTMLElement;
  private readonly badgeEl: HTMLElement;
  private readonly nameEl: HTMLElement;
  private readonly regionEl: HTMLElement;
  private readonly statEl: HTMLElement;
  private readonly storyEl: HTMLElement;
  private readonly countEl: HTMLElement;
  private filter: ExtremeFilter = "all";
  private onKey: ((event: KeyboardEvent) => void) | null = null;

  constructor(private readonly handlers: ExtremePanelHandlers) {
    const root = document.createElement("aside");
    root.className = "extremes";
    root.hidden = true;
    root.setAttribute("role", "region");
    root.setAttribute("aria-label", "Earth's Extremes");

    const head = document.createElement("div");
    head.className = "extremes__head";
    const titles = document.createElement("div");
    const kicker = document.createElement("p");
    kicker.className = "extremes__kicker";
    kicker.textContent = "Earth's Extremes";
    const title = document.createElement("h2");
    title.className = "extremes__title";
    title.textContent = "Record-holding places";
    titles.append(kicker, title);
    const close = document.createElement("button");
    close.type = "button";
    close.className = "extremes__close";
    close.textContent = "Close";
    close.setAttribute("aria-label", "Close Earth's Extremes");
    close.addEventListener("click", () => this.handlers.onClose());
    head.append(titles, close);

    const chips = document.createElement("div");
    chips.className = "extremes__chips";
    chips.setAttribute("role", "toolbar");
    chips.setAttribute("aria-label", "Filter extremes");
    for (const category of EXTREME_CATEGORIES) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "extremes__chip";
      chip.dataset.filter = category.id;
      chip.textContent = category.label;
      chip.addEventListener("click", () => {
        this.handlers.onFilter(category.id);
      });
      chips.append(chip);
    }

    this.listEl = document.createElement("div");
    this.listEl.className = "extremes__list";
    this.listEl.setAttribute("role", "list");

    const card = document.createElement("div");
    card.className = "extremes__card";
    this.badgeEl = document.createElement("p");
    this.badgeEl.className = "extremes__badge";
    this.nameEl = document.createElement("h3");
    this.nameEl.className = "extremes__name";
    this.regionEl = document.createElement("p");
    this.regionEl.className = "extremes__region";
    this.statEl = document.createElement("p");
    this.statEl.className = "extremes__stat";
    this.storyEl = document.createElement("p");
    this.storyEl.className = "extremes__story";
    this.countEl = document.createElement("p");
    this.countEl.className = "extremes__count";
    card.append(
      this.badgeEl,
      this.nameEl,
      this.regionEl,
      this.statEl,
      this.storyEl,
      this.countEl
    );

    const nav = document.createElement("div");
    nav.className = "extremes__nav";
    nav.append(
      navButton("Previous", "extremes__prev", () => this.handlers.onPrev()),
      navButton("Random", "extremes__random", () => this.handlers.onRandom()),
      navButton("Next", "extremes__next", () => this.handlers.onNext())
    );

    root.append(head, chips, this.listEl, card, nav);
    document.body.append(root);
    this.root = root;
  }

  show(
    current: EarthExtreme,
    list: readonly EarthExtreme[],
    filter: ExtremeFilter
  ): void {
    this.filter = filter;
    this.paintChips();
    this.paintList(current, list);
    this.paintCard(current, list);
    this.root.hidden = false;
    document.body.classList.add("extremes-open");
    this.bindKeys();
  }

  hide(): void {
    this.root.hidden = true;
    document.body.classList.remove("extremes-open");
    this.unbindKeys();
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  private paintChips(): void {
    for (const chip of this.root.querySelectorAll<HTMLButtonElement>(
      ".extremes__chip"
    )) {
      const on = chip.dataset.filter === this.filter;
      chip.classList.toggle("is-on", on);
      chip.setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  private paintList(
    current: EarthExtreme,
    list: readonly EarthExtreme[]
  ): void {
    this.listEl.replaceChildren();
    for (const extreme of list) {
      const row = document.createElement("button");
      row.type = "button";
      row.className = "extremes__row";
      row.setAttribute("role", "listitem");
      if (extreme.id === current.id) row.classList.add("is-on");
      const badge = document.createElement("span");
      badge.className = "extremes__row-badge";
      badge.textContent = extreme.badge;
      const name = document.createElement("span");
      name.className = "extremes__row-name";
      name.textContent = extreme.name;
      row.append(badge, name);
      row.addEventListener("click", () => this.handlers.onPick(extreme.id));
      this.listEl.append(row);
    }
  }

  private paintCard(
    current: EarthExtreme,
    list: readonly EarthExtreme[]
  ): void {
    this.badgeEl.textContent = current.badge;
    this.nameEl.textContent = current.name;
    this.regionEl.textContent = current.region;
    this.statEl.textContent = current.stat;
    this.storyEl.textContent = current.story;
    const index = list.findIndex((extreme) => extreme.id === current.id);
    const place = index < 0 ? 1 : index + 1;
    this.countEl.textContent = `${place} of ${list.length}`;
  }

  private bindKeys(): void {
    if (this.onKey) return;
    this.onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") this.handlers.onClose();
      if (event.key === "ArrowRight") this.handlers.onNext();
      if (event.key === "ArrowLeft") this.handlers.onPrev();
    };
    window.addEventListener("keydown", this.onKey);
  }

  private unbindKeys(): void {
    if (!this.onKey) return;
    window.removeEventListener("keydown", this.onKey);
    this.onKey = null;
  }
}

function navButton(
  label: string,
  className: string,
  onClick: () => void
): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}
