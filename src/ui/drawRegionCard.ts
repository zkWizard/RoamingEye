import { drawBannerText, type DrawPhase } from "../lib/chartPlain";
import { REGION_SAMPLES, type RegionSample } from "../lib/regionSamples";
import { REGION_CHECKING } from "../lib/regionSummary";
import {
  clearDrawRegionCardPlace,
  placeDrawRegionCard,
} from "./drawRegionLayout";

export interface DrawRegionCardHandlers {
  onClose: () => void;
  onDrawAgain: () => void;
  onSample: (sample: RegionSample) => void;
}

/**
 * Compact Draw region card: one plain instruction, three sample areas,
 * then the size and a sentence from the real history.
 */
export class DrawRegionCard {
  readonly root: HTMLElement;
  private readonly title: HTMLElement;
  private readonly lead: HTMLElement;
  private readonly samples: HTMLElement;
  private readonly result: HTMLElement;
  private readonly placeName: HTMLElement;
  private readonly sizeEl: HTMLElement;
  private readonly sentenceEl: HTMLElement;
  private readonly againBtn: HTMLButtonElement;
  private placeFrame = 0;
  private open = false;
  private readonly probeWatch: ResizeObserver | null;

  constructor(handlers: DrawRegionCardHandlers) {
    this.root = document.createElement("div");
    this.root.className = "draw-banner";
    this.root.hidden = true;
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-modal", "false");
    this.root.setAttribute("aria-labelledby", "draw-card-title");

    const card = document.createElement("div");
    card.className = "draw-card";

    this.title = document.createElement("h2");
    this.title.id = "draw-card-title";
    this.title.className = "draw-card__title";
    this.title.textContent = "Draw a region";

    this.lead = document.createElement("p");
    this.lead.className = "draw-banner__text";
    this.lead.setAttribute("role", "status");

    this.samples = document.createElement("div");
    this.samples.className = "draw-card__samples";
    this.samples.setAttribute("role", "group");
    this.samples.setAttribute("aria-label", "Sample areas");
    for (const sample of REGION_SAMPLES) {
      this.samples.append(
        sampleButton(sample, () => handlers.onSample(sample))
      );
    }

    this.result = document.createElement("div");
    this.result.className = "draw-card__result";
    this.result.hidden = true;
    this.placeName = document.createElement("p");
    this.placeName.className = "draw-card__place";
    this.sizeEl = document.createElement("p");
    this.sizeEl.className = "draw-card__size";
    this.sentenceEl = document.createElement("p");
    this.sentenceEl.className = "draw-card__sentence";
    this.sentenceEl.setAttribute("role", "status");
    this.result.append(this.placeName, this.sizeEl, this.sentenceEl);

    const actions = document.createElement("div");
    actions.className = "draw-card__actions";
    this.againBtn = actionButton("Draw again", () => handlers.onDrawAgain());
    this.againBtn.hidden = true;
    const closeBtn = actionButton("Close", () => handlers.onClose());
    closeBtn.classList.add("draw-banner__cancel");
    closeBtn.setAttribute("aria-label", "Close");
    actions.append(this.againBtn, closeBtn);

    card.append(this.title, this.lead, this.samples, this.result, actions);
    this.root.append(card);
    document.getElementById("app")?.append(this.root);

    window.addEventListener("resize", () => this.schedulePlace());
    const probe = document.getElementById("probe-panel");
    this.probeWatch =
      probe && typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => this.schedulePlace())
        : null;
    if (probe) this.probeWatch?.observe(probe);
  }

  isOpen(): boolean {
    return this.open;
  }

  showDraw(phase: DrawPhase, coarse: boolean): void {
    this.open = true;
    this.root.hidden = false;
    document.getElementById("app")?.classList.add("is-draw-card");
    document.getElementById("app")?.classList.remove("is-draw-summary");
    this.lead.hidden = false;
    this.lead.textContent = drawBannerText(phase, coarse);
    this.samples.hidden = phase !== "ready";
    this.result.hidden = true;
    this.againBtn.hidden = true;
    this.schedulePlace();
  }

  showSummary(place: string, size: string, sentence = REGION_CHECKING): void {
    this.open = true;
    this.root.hidden = false;
    document.getElementById("app")?.classList.add("is-draw-card");
    document.getElementById("app")?.classList.add("is-draw-summary");
    this.lead.hidden = true;
    this.lead.textContent = "";
    this.samples.hidden = true;
    this.result.hidden = false;
    this.placeName.textContent = place;
    this.sizeEl.textContent = size;
    this.sentenceEl.textContent = sentence;
    this.againBtn.hidden = false;
    this.schedulePlace();
  }

  setSentence(sentence: string): void {
    if (!this.open || this.result.hidden) return;
    this.sentenceEl.textContent = sentence;
    this.schedulePlace();
  }

  hide(): void {
    if (!this.open && this.root.hidden) return;
    this.open = false;
    this.root.hidden = true;
    this.root.style.maxHeight = "";
    this.root.style.left = "";
    this.root.style.right = "";
    this.root.style.transform = "";
    this.root.style.width = "";
    document.getElementById("app")?.classList.remove("is-draw-card");
    document.getElementById("app")?.classList.remove("is-draw-summary");
    clearDrawRegionCardPlace();
  }

  private schedulePlace(): void {
    if (!this.open) return;
    if (this.placeFrame) cancelAnimationFrame(this.placeFrame);
    this.placeFrame = requestAnimationFrame(() => {
      this.placeFrame = 0;
      placeDrawRegionCard(this.root);
    });
  }
}

function actionButton(label: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "draw-card__button";
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

function sampleButton(
  sample: RegionSample,
  onClick: () => void
): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "draw-card__sample";
  button.dataset.sample = sample.id;
  button.textContent = sample.title;
  button.setAttribute("aria-label", `Use the ${sample.title} sample area`);
  button.addEventListener("click", onClick);
  return button;
}
