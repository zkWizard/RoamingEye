import type { Wonder } from "./deck";
import { WONDER_CARD_COPY } from "./uiState";

export interface WonderCardHandlers {
  onAnother: () => void;
  onShare: () => void;
  onOverTime: () => void;
  onClose: () => void;
}

/**
 * Compact card for the wonder the camera just landed on. Mounted on
 * document.body so it sits above the globe chrome.
 */
export class WonderCard {
  readonly root: HTMLElement;
  private readonly nameEl: HTMLElement;
  private readonly regionEl: HTMLElement;
  private readonly blurbEl: HTMLElement;
  private readonly shareBtn: HTMLButtonElement;
  private shareTimer: ReturnType<typeof setTimeout> | undefined;
  private onKey: ((event: KeyboardEvent) => void) | null = null;
  private dockWatch: ResizeObserver | null = null;
  private readonly placeOnDock = (): void => {
    this.placeAboveDock();
  };

  constructor(private readonly handlers: WonderCardHandlers) {
    const root = document.createElement("aside");
    root.className = "wonder-card";
    root.hidden = true;
    root.setAttribute("role", "region");
    root.setAttribute("aria-label", "Earth wonder");

    const head = document.createElement("div");
    head.className = "wonder-card__head";
    const titles = document.createElement("div");
    titles.className = "wonder-card__titles";
    this.nameEl = document.createElement("h2");
    this.nameEl.className = "wonder-card__name";
    this.regionEl = document.createElement("p");
    this.regionEl.className = "wonder-card__region";
    titles.append(this.nameEl, this.regionEl);

    const close = document.createElement("button");
    close.type = "button";
    close.className = "wonder-card__close";
    close.textContent = WONDER_CARD_COPY.close;
    close.setAttribute("aria-label", "Close wonder card");
    close.addEventListener("click", () => this.handlers.onClose());
    head.append(titles, close);

    this.blurbEl = document.createElement("p");
    this.blurbEl.className = "wonder-card__blurb";

    const actions = document.createElement("div");
    actions.className = "wonder-card__actions";
    const another = document.createElement("button");
    another.type = "button";
    another.className = "wonder-card__another";
    another.textContent = WONDER_CARD_COPY.another;
    another.addEventListener("click", () => this.handlers.onAnother());
    this.shareBtn = document.createElement("button");
    this.shareBtn.type = "button";
    this.shareBtn.className = "wonder-card__share";
    this.shareBtn.textContent = WONDER_CARD_COPY.share;
    this.shareBtn.addEventListener("click", () => this.handlers.onShare());
    const overTime = document.createElement("button");
    overTime.type = "button";
    overTime.className = "wonder-card__over-time";
    overTime.textContent = WONDER_CARD_COPY.overTime;
    overTime.addEventListener("click", () => this.handlers.onOverTime());
    actions.append(another, this.shareBtn, overTime);

    root.append(head, this.blurbEl, actions);
    document.body.append(root);
    this.root = root;
  }

  show(wonder: Wonder): void {
    this.nameEl.textContent = wonder.name;
    this.regionEl.textContent = wonder.region;
    this.blurbEl.textContent = wonder.blurb;
    this.shareBtn.textContent = WONDER_CARD_COPY.share;
    this.root.hidden = false;
    document.body.classList.add("wonder-card-open");
    this.bindKeys();
    this.watchDock();
    this.placeAboveDock();
  }

  hide(): void {
    this.root.hidden = true;
    document.body.classList.remove("wonder-card-open");
    this.unbindKeys();
    this.unwatchDock();
    this.root.style.removeProperty("bottom");
  }

  flashCopied(): void {
    this.flashShare(WONDER_CARD_COPY.copied);
  }

  flashShared(): void {
    this.flashShare(WONDER_CARD_COPY.shared);
  }

  private flashShare(label: string): void {
    this.shareBtn.textContent = label;
    clearTimeout(this.shareTimer);
    this.shareTimer = setTimeout(() => {
      this.shareBtn.textContent = WONDER_CARD_COPY.share;
    }, 1600);
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  private bindKeys(): void {
    if (this.onKey) return;
    this.onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") this.handlers.onClose();
    };
    window.addEventListener("keydown", this.onKey);
  }

  private unbindKeys(): void {
    if (!this.onKey) return;
    window.removeEventListener("keydown", this.onKey);
    this.onKey = null;
  }

  /** Rain and snow grows the dock, so the card has to sit on the live top. */
  private placeAboveDock(): void {
    if (this.root.hidden) return;
    const phone = window.matchMedia("(max-width: 540px)").matches;
    if (phone || window.innerHeight <= 500) {
      this.root.style.removeProperty("bottom");
      return;
    }
    const dock = document.querySelector("#controls");
    if (!(dock instanceof HTMLElement)) return;
    const top = dock.getBoundingClientRect().top;
    if (!(top > 0)) return;
    const bottom = Math.max(16, Math.round(window.innerHeight - top + 12));
    this.root.style.bottom = `${bottom}px`;
  }

  private watchDock(): void {
    if (this.dockWatch) return;
    this.dockWatch = new ResizeObserver(() => this.placeAboveDock());
    const dock = document.querySelector("#controls");
    if (dock) this.dockWatch.observe(dock);
    window.addEventListener("resize", this.placeOnDock);
  }

  private unwatchDock(): void {
    this.dockWatch?.disconnect();
    this.dockWatch = null;
    window.removeEventListener("resize", this.placeOnDock);
  }
}
