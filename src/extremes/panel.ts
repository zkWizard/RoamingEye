import { EXTREME_CATEGORIES, type EarthExtreme } from "./data";
import type { ExtremeFilter } from "./nav";
import { extremePictureUrl } from "./picture";

export interface ExtremePanelHandlers {
  onPick: (id: string) => void;
  onPrev: () => void;
  onNext: () => void;
  onRandom: () => void;
  onFilter: (filter: ExtremeFilter) => void;
  onClose: () => void;
}

/**
 * Showcase panel: kind chips, a picture of the place, the record card,
 * a list of stops, and Previous, Next, and Any place.
 */
export class ExtremePanel {
  readonly root: HTMLElement;
  private readonly listEl: HTMLElement;
  private readonly pictureEl: HTMLImageElement;
  private readonly pictureWrap: HTMLElement;
  private readonly badgeEl: HTMLElement;
  private readonly nameEl: HTMLElement;
  private readonly regionEl: HTMLElement;
  private readonly statEl: HTMLElement;
  private readonly storyEl: HTMLElement;
  private readonly countEl: HTMLElement;
  private filter: ExtremeFilter = "all";
  private pictureFails = 0;
  private pictureGen = 0;
  private pictureUrl = "";
  private pictureTimer = 0;
  private pictureRetrying = false;
  private pictureLoader: HTMLImageElement | null = null;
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
    title.textContent = "Hottest, coldest, highest";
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
    chips.setAttribute("aria-label", "Pick a kind of place");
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

    this.pictureWrap = document.createElement("div");
    this.pictureWrap.className = "extremes__picture-wrap";
    this.pictureEl = document.createElement("img");
    this.pictureEl.className = "extremes__picture";
    this.pictureEl.alt = "";
    this.pictureEl.decoding = "async";
    this.pictureWrap.append(this.pictureEl);

    const card = document.createElement("div");
    card.className = "extremes__card";
    this.badgeEl = document.createElement("p");
    this.badgeEl.className = "extremes__badge";
    this.nameEl = document.createElement("h3");
    this.nameEl.className = "extremes__name";
    this.regionEl = document.createElement("p");
    this.regionEl.className = "extremes__region";
    this.countEl = document.createElement("span");
    this.countEl.className = "extremes__count";
    this.regionEl.append(this.countEl);
    this.statEl = document.createElement("p");
    this.statEl.className = "extremes__stat";
    this.storyEl = document.createElement("p");
    this.storyEl.className = "extremes__story";
    card.append(
      this.badgeEl,
      this.nameEl,
      this.regionEl,
      this.statEl,
      this.storyEl
    );

    this.listEl = document.createElement("div");
    this.listEl.className = "extremes__list";
    this.listEl.setAttribute("role", "list");
    this.listEl.setAttribute("aria-label", "Places in this list");

    const nav = document.createElement("div");
    nav.className = "extremes__nav";
    nav.append(
      navButton("Previous", "extremes__prev", () => this.handlers.onPrev()),
      navButton("Any place", "extremes__random", () =>
        this.handlers.onRandom()
      ),
      navButton("Next", "extremes__next", () => this.handlers.onNext())
    );

    const body = document.createElement("div");
    body.className = "extremes__body";
    body.append(this.pictureWrap, card);

    root.append(head, chips, body, this.listEl, nav);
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
    this.paintPicture(current);
    this.paintCard(current, list);
    this.paintList(current, list);
    this.root.hidden = false;
    this.root.scrollTop = 0;
    document.body.classList.add("extremes-open");
    this.bindKeys();
    window.requestAnimationFrame(() => {
      this.root.scrollTop = 0;
      this.revealCurrentRow();
    });
  }

  private revealCurrentRow(): void {
    const on = this.listEl.querySelector(".extremes__row.is-on");
    if (!(on instanceof HTMLElement) || this.root.hidden) return;
    const listBox = this.listEl.getBoundingClientRect();
    const onBox = on.getBoundingClientRect();
    if (this.listEl.scrollWidth > this.listEl.clientWidth + 1) {
      this.listEl.scrollLeft +=
        onBox.left - listBox.left - (this.listEl.clientWidth - onBox.width) / 2;
    }
    if (this.listEl.scrollHeight > this.listEl.clientHeight + 1) {
      this.listEl.scrollTop +=
        onBox.top - listBox.top - (this.listEl.clientHeight - onBox.height) / 2;
    }
  }

  hide(): void {
    this.root.hidden = true;
    document.body.classList.remove("extremes-open");
    this.pictureGen += 1;
    this.stopPictureLoader();
    this.clearPictureRetry();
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

  private paintPicture(current: EarthExtreme): void {
    this.clearPictureRetry();
    this.stopPictureLoader();
    this.pictureGen += 1;
    this.pictureFails = 0;
    this.pictureRetrying = false;
    this.pictureWrap.classList.remove("is-ready", "is-fallback");
    this.pictureWrap.dataset.kind = current.pictureKind;
    this.pictureEl.alt = `${current.name}, ${current.region}`;
    this.pictureEl.removeAttribute("src");
    this.pictureUrl = extremePictureUrl({
      lat: current.pictureLat ?? current.lat,
      lon: current.pictureLon ?? current.lon,
      halfDeg: current.pictureHalfDeg,
      kind: current.pictureKind,
    });
    this.loadPicture(this.pictureUrl, this.pictureGen);
  }

  private loadPicture(url: string, gen: number): void {
    const loader = new Image();
    this.pictureLoader = loader;
    loader.decoding = "async";
    loader.onload = () => {
      if (gen !== this.pictureGen || this.root.hidden) return;
      if (loader.naturalWidth < 1) {
        this.retryPicture(gen);
        return;
      }
      this.pictureEl.src = url;
      this.pictureWrap.classList.add("is-ready");
      this.pictureWrap.classList.remove("is-fallback");
    };
    loader.onerror = () => {
      if (gen !== this.pictureGen || this.root.hidden) return;
      this.retryPicture(gen);
    };
    loader.src = url;
  }

  private retryPicture(gen: number): void {
    if (gen !== this.pictureGen) return;
    if (this.pictureRetrying || this.root.hidden || !this.pictureUrl) return;
    this.pictureFails += 1;
    if (this.pictureFails > 2) {
      this.pictureWrap.classList.add("is-fallback");
      this.pictureEl.removeAttribute("src");
      return;
    }
    const url = this.pictureUrl;
    const next = `${url}${url.includes("?") ? "&" : "?"}retry=${this.pictureFails}`;
    this.pictureRetrying = true;
    this.pictureTimer = window.setTimeout(
      () => {
        this.pictureTimer = 0;
        this.pictureRetrying = false;
        if (gen !== this.pictureGen || this.root.hidden) return;
        this.loadPicture(next, gen);
      },
      this.pictureFails === 1 ? 1200 : 2800
    );
  }

  private clearPictureRetry(): void {
    if (this.pictureTimer) window.clearTimeout(this.pictureTimer);
    this.pictureTimer = 0;
    this.pictureRetrying = false;
  }

  private stopPictureLoader(): void {
    if (!this.pictureLoader) return;
    this.pictureLoader.onload = null;
    this.pictureLoader.onerror = null;
    this.pictureLoader.src = "";
    this.pictureLoader = null;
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
      row.textContent = extreme.name;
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
    this.statEl.textContent = current.stat;
    this.storyEl.textContent = current.story;
    const index = list.findIndex((extreme) => extreme.id === current.id);
    const place = index < 0 ? 1 : index + 1;
    this.regionEl.replaceChildren(
      document.createTextNode(current.region),
      this.countEl
    );
    this.countEl.textContent = `${place} of ${list.length}`;
  }

  private bindKeys(): void {
    if (this.onKey) return;
    this.onKey = (event: KeyboardEvent) => {
      if (!this.cardOwnsKeys(event)) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.handlers.onClose();
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.handlers.onNext();
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.handlers.onPrev();
      }
    };
    window.addEventListener("keydown", this.onKey, true);
  }

  private unbindKeys(): void {
    if (!this.onKey) return;
    window.removeEventListener("keydown", this.onKey, true);
    this.onKey = null;
  }

  /** True when the showcase is the control the visitor is using. */
  private cardOwnsKeys(event: KeyboardEvent): boolean {
    if (this.root.hidden) return false;
    const active = document.activeElement;
    if (typingInField(event.target) || typingInField(active)) return false;
    const discover = document.getElementById("discover-panel");
    if (discover && !discover.hidden) return false;
    if (document.querySelector(".layer-selector__panel.is-open")) return false;
    const nodes = [event.target, active].filter(
      (node): node is Element => node instanceof Element
    );
    if (nodes.some((node) => node.closest(".extremes"))) return true;
    const busy =
      "#discover-panel, .layer-selector, #layer-selector, #controls, #timeline, .timeline, .search, #search, .toolbar, #actions, canvas, [role='dialog'], [role='listbox'], [role='menu']";
    if (nodes.some((node) => node.closest(busy))) return false;
    return (
      active === document.body ||
      active === document.documentElement ||
      active === null
    );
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

function typingInField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.isContentEditable
  );
}
