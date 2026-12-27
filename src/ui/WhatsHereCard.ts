import type { WhatsHereView } from "../place/whatsHere";

export interface WhatsHereCardHost {
  lookCloser(): void;
  compareOverTime(): void;
  seeHistoryChart(): void;
  shareSpot(): void;
  savePostcard(): void;
  onClose(): void;
}

/**
 * Everyday card for a tapped spot. It paints the view it is given and
 * does not fetch. The place-card look is reused so a search and a tap
 * feel like the same family of cards.
 */
export class WhatsHereCard {
  readonly root: HTMLElement;
  private readonly kickerEl: HTMLElement;
  private readonly nameEl: HTMLElement;
  private readonly summaryEl: HTMLElement;
  private readonly timeEl: HTMLElement;
  private readonly weatherEl: HTMLElement;
  private readonly sunEl: HTMLElement;
  private readonly coordsEl: HTMLElement;
  private onKey: ((event: KeyboardEvent) => void) | null = null;

  constructor(private readonly host: WhatsHereCardHost) {
    const root = document.createElement("aside");
    root.className = "searched-place whats-here";
    root.hidden = true;
    root.setAttribute("role", "region");
    root.setAttribute("aria-label", "What's here?");

    const head = document.createElement("div");
    head.className = "searched-place__head";
    const titles = document.createElement("div");
    titles.className = "searched-place__titles";
    this.kickerEl = document.createElement("p");
    this.kickerEl.className = "whats-here__kicker";
    this.nameEl = document.createElement("h2");
    this.nameEl.className = "searched-place__name";
    this.summaryEl = document.createElement("p");
    this.summaryEl.className = "searched-place__description";
    titles.append(this.kickerEl, this.nameEl, this.summaryEl);
    const close = document.createElement("button");
    close.type = "button";
    close.className = "searched-place__close";
    close.textContent = "Close";
    close.setAttribute("aria-label", "Close what's here card");
    close.addEventListener("click", () => this.close());
    head.append(titles, close);

    this.timeEl = line("searched-place__time");
    this.weatherEl = line("searched-place__weather");
    this.sunEl = line("searched-place__sun");
    this.coordsEl = line("whats-here__coords");

    const actions = document.createElement("div");
    actions.className = "whats-here__actions";
    actions.append(
      actionButton("Look closer", () => this.host.lookCloser()),
      actionButton("Compare over time", () => this.host.compareOverTime()),
      actionButton("See history chart", () => this.host.seeHistoryChart()),
      shareButton(() => this.host.shareSpot()),
      actionButton("Save postcard", () => this.host.savePostcard())
    );

    root.append(
      head,
      this.timeEl,
      this.weatherEl,
      this.sunEl,
      actions,
      this.coordsEl
    );
    document.body.append(root);
    this.root = root;
  }

  open(view: WhatsHereView): void {
    this.root.hidden = false;
    this.root.scrollTop = 0;
    document.body.classList.add("searched-place-open");
    this.apply(view);
    this.listen();
  }

  apply(view: WhatsHereView): void {
    if (this.root.hidden) return;
    this.kickerEl.textContent = view.kicker;
    this.nameEl.textContent = view.title;
    this.summaryEl.textContent = view.summary;
    this.summaryEl.hidden = !view.summary;
    this.setLine(this.timeEl, view.time);
    this.setLine(this.weatherEl, view.weather);
    this.setLine(this.sunEl, view.sun);
    this.setLine(this.coordsEl, view.coords);
  }

  close(): void {
    if (this.root.hidden) return;
    this.root.hidden = true;
    if (!document.querySelector(".searched-place:not([hidden])")) {
      document.body.classList.remove("searched-place-open");
    }
    if (this.onKey) {
      document.removeEventListener("keydown", this.onKey);
      this.onKey = null;
    }
    this.host.onClose();
  }

  private listen(): void {
    if (this.onKey) return;
    this.onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || this.root.hidden) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA")
      ) {
        return;
      }
      this.close();
    };
    document.addEventListener("keydown", this.onKey);
  }

  private setLine(el: HTMLElement, text: string | null): void {
    el.hidden = !text;
    el.textContent = text ?? "";
  }
}

function line(className: string): HTMLParagraphElement {
  const el = document.createElement("p");
  el.className = className;
  el.hidden = true;
  return el;
}

function actionButton(label: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "whats-here__action";
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

function shareButton(onClick: () => void): HTMLButtonElement {
  const button = actionButton("Share this spot", onClick);
  button.dataset.share = "1";
  return button;
}
