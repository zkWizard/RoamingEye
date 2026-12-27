import { drawBannerText, type DrawPhase } from "../lib/chartPlain";
import { REGION_SAMPLES, type RegionSample } from "../lib/regionSamples";
import {
  clearDrawRegionCardPlace,
  placeDrawRegionCard,
} from "./drawRegionLayout";

export interface DrawRegionCardHandlers {
  onClose: () => void;
  onSample: (sample: RegionSample) => void;
}

/**
 * Compact Draw region card: one plain instruction and three sample areas.
 * The size and the change sentence live on the history card after a pick.
 */
export class DrawRegionCard {
  readonly root: HTMLElement;
  private readonly lead: HTMLElement;
  private readonly samples: HTMLElement;
  private placeFrame = 0;
  private open = false;

  constructor(handlers: DrawRegionCardHandlers) {
    this.root = document.createElement("div");
    this.root.className = "draw-banner";
    this.root.hidden = true;
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-modal", "false");
    this.root.setAttribute("aria-labelledby", "draw-card-title");

    const card = document.createElement("div");
    card.className = "draw-card";

    const title = document.createElement("h2");
    title.id = "draw-card-title";
    title.className = "draw-card__title";
    title.textContent = "Draw a region";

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

    const actions = document.createElement("div");
    actions.className = "draw-card__actions";
    const closeBtn = actionButton("Close", () => handlers.onClose());
    closeBtn.classList.add("draw-banner__cancel");
    closeBtn.setAttribute("aria-label", "Close");
    actions.append(closeBtn);

    card.append(title, this.lead, this.samples, actions);
    this.root.append(card);
    document.getElementById("app")?.append(this.root);

    window.addEventListener("resize", () => this.schedulePlace());
  }

  isOpen(): boolean {
    return this.open;
  }

  showDraw(phase: DrawPhase, coarse: boolean, keyboard = false): void {
    this.open = true;
    this.root.hidden = false;
    document.getElementById("app")?.classList.add("is-draw-card");
    document.getElementById("app")?.classList.remove("is-draw-summary");
    this.lead.textContent = drawBannerText(phase, coarse, keyboard);
    this.samples.hidden = phase !== "ready";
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
