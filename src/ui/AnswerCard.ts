import { QUESTION_EXAMPLES } from "../lib/search/questions";

/**
 * A short answer under the search field. The text is whatever the feeds
 * returned. This file does not fetch.
 */

export interface AnswerModel {
  text: string;
  source: string;
  /** Clickable questions, when this one was not understood. */
  examples?: readonly string[];
}

export class AnswerCard {
  private readonly root: HTMLElement;
  private readonly textEl: HTMLParagraphElement;
  private readonly sourceEl: HTMLParagraphElement;
  private readonly examplesEl: HTMLDivElement;
  private onExample: (question: string) => void = () => {};
  private onDismiss: () => void = () => {};
  private readonly onKey: (event: KeyboardEvent) => void;

  constructor(parent: HTMLElement = document.body) {
    const root = document.createElement("aside");
    root.className = "answer-card";
    root.hidden = true;
    root.setAttribute("role", "status");
    root.setAttribute("aria-live", "polite");

    const close = document.createElement("button");
    close.type = "button";
    close.className = "answer-card__close";
    close.setAttribute("aria-label", "Close answer");
    close.textContent = "Close";
    close.addEventListener("click", () => this.hide());
    const bar = document.createElement("div");
    bar.className = "answer-card__bar";
    bar.append(close);

    this.textEl = document.createElement("p");
    this.textEl.className = "answer-card__text";
    this.sourceEl = document.createElement("p");
    this.sourceEl.className = "answer-card__source";
    this.examplesEl = document.createElement("div");
    this.examplesEl.className = "answer-card__examples";

    root.append(bar, this.textEl, this.sourceEl, this.examplesEl);
    parent.append(root);
    this.root = root;
    this.onKey = (event) => {
      if (event.key === "Escape" && !this.root.hidden) this.hide();
    };
  }

  show(
    model: AnswerModel,
    onExample: (question: string) => void,
    onDismiss: () => void = () => {}
  ): void {
    this.onExample = onExample;
    this.onDismiss = onDismiss;
    this.textEl.textContent = model.text;
    this.sourceEl.textContent = model.source;
    this.sourceEl.hidden = model.source.length === 0;
    this.examplesEl.replaceChildren();
    const examples = model.examples ?? [];
    this.examplesEl.hidden = examples.length === 0;
    for (const question of examples) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "answer-card__example";
      button.textContent = question.charAt(0).toUpperCase() + question.slice(1);
      button.addEventListener("click", () => this.onExample(question));
      this.examplesEl.append(button);
    }
    this.root.hidden = false;
    document.addEventListener("keydown", this.onKey);
  }

  hide(): void {
    if (this.root.hidden) return;
    this.root.hidden = true;
    document.removeEventListener("keydown", this.onKey);
    const dismiss = this.onDismiss;
    this.onDismiss = () => {};
    dismiss();
  }
}

let card: AnswerCard | undefined;

export function showAnswerCard(
  model: AnswerModel,
  onExample: (question: string) => void,
  onDismiss: () => void = () => {}
): void {
  card ??= new AnswerCard();
  card.show(model, onExample, onDismiss);
}

export function dismissAnswerCard(): void {
  card?.hide();
}

export function exampleQuestions(): readonly string[] {
  return QUESTION_EXAMPLES;
}
