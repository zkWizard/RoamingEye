/**
 * The Play choice and the large date a visitor sees while the timeline runs.
 * Loaded on the first Play press so the entry chunk stays small.
 */

import {
  PLAY_AGAIN_LABEL,
  PLAY_SEASONS_LABEL,
  PLAY_YEARS_LABEL,
  playSeasonsHint,
  playYearsHint,
} from "../lib/timePlay";
import type { YearMonth } from "../lib/timeline";

export interface PlayStageHandlers {
  onYears: () => void;
  onSeasons: () => void;
  onAgain: () => void;
  onDismiss: () => void;
}

let choiceEl: HTMLDivElement | undefined;
let stageEl: HTMLDivElement | undefined;
let cardEl: HTMLDivElement | undefined;
let dateEl: HTMLParagraphElement | undefined;
let lineEl: HTMLParagraphElement | undefined;
let againEl: HTMLButtonElement | undefined;
let closeEl: HTMLButtonElement | undefined;
let yearsHintEl: HTMLSpanElement | undefined;
let seasonsHintEl: HTMLSpanElement | undefined;
let handlers: PlayStageHandlers | undefined;
let finishTimer: number | undefined;
let placed = false;

function playButton(): HTMLButtonElement | null {
  const btn = document.querySelector(".timeline__play");
  return btn instanceof HTMLButtonElement ? btn : null;
}

function dockTop(): number {
  const dock = document.querySelector("#controls");
  if (!(dock instanceof HTMLElement)) return window.innerHeight - 120;
  return dock.getBoundingClientRect().top;
}

function place(el: HTMLElement): void {
  const gap = el.classList.contains("play-stage") ? 28 : 12;
  const bottom = Math.max(gap, window.innerHeight - dockTop() + gap);
  el.style.bottom = `${bottom}px`;
}

function replaceVisible(): void {
  if (choiceEl && !choiceEl.hidden) place(choiceEl);
  if (stageEl && !stageEl.hidden) place(stageEl);
}

function watchPlacement(): void {
  if (placed) return;
  placed = true;
  window.addEventListener("resize", replaceVisible);
  const dock = document.querySelector("#controls");
  if (dock instanceof HTMLElement && typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => replaceVisible()).observe(dock);
  }
}

function setChoiceOpen(open: boolean): void {
  const btn = playButton();
  if (!btn) return;
  if (!open) {
    btn.removeAttribute("aria-haspopup");
    btn.removeAttribute("aria-expanded");
    return;
  }
  btn.setAttribute("aria-haspopup", "dialog");
  btn.setAttribute("aria-expanded", "true");
}

function focusPlay(): void {
  playButton()?.focus();
}

function clearFinishTimer(): void {
  if (finishTimer === undefined) return;
  window.clearTimeout(finishTimer);
  finishTimer = undefined;
}

function stageHasFocus(): boolean {
  return !!stageEl && stageEl.contains(document.activeElement);
}

function scheduleFinishHide(): void {
  clearFinishTimer();
  finishTimer = window.setTimeout(() => {
    if (stageHasFocus()) {
      scheduleFinishHide();
      return;
    }
    hidePlayStage();
    handlers?.onDismiss();
  }, 8000);
}

function ensureStage(): void {
  if (stageEl) return;
  stageEl = document.createElement("div");
  stageEl.className = "play-stage";
  stageEl.hidden = true;

  cardEl = document.createElement("div");
  cardEl.className = "play-stage__card";

  dateEl = document.createElement("p");
  dateEl.className = "play-stage__date";
  lineEl = document.createElement("p");
  lineEl.className = "play-stage__line";
  againEl = document.createElement("button");
  againEl.type = "button";
  againEl.className = "play-stage__again";
  againEl.textContent = PLAY_AGAIN_LABEL;
  againEl.hidden = true;
  againEl.addEventListener("click", () => {
    handlers?.onAgain();
    focusPlay();
  });

  closeEl = document.createElement("button");
  closeEl.type = "button";
  closeEl.className = "play-stage__close";
  closeEl.textContent = "Close";
  closeEl.hidden = true;
  closeEl.addEventListener("click", () => {
    hidePlayStage();
    handlers?.onDismiss();
    focusPlay();
  });

  const actions = document.createElement("div");
  actions.className = "play-stage__actions";
  actions.append(againEl, closeEl);
  cardEl.append(dateEl, lineEl, actions);
  stageEl.append(cardEl);
  document.body.append(stageEl);
  watchPlacement();
}

function choiceButton(
  title: string,
  hintClass: string,
  isDefault: boolean
): { btn: HTMLButtonElement; hint: HTMLSpanElement } {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = isDefault
    ? "play-choice__btn is-default"
    : "play-choice__btn";
  const name = document.createElement("span");
  name.className = "play-choice__title";
  name.textContent = title;
  const hint = document.createElement("span");
  hint.className = `play-choice__hint ${hintClass}`;
  btn.append(name, hint);
  return { btn, hint };
}

function ensureChoice(): void {
  if (choiceEl) return;
  choiceEl = document.createElement("div");
  choiceEl.className = "play-choice";
  choiceEl.hidden = true;
  choiceEl.setAttribute("role", "dialog");
  choiceEl.setAttribute("aria-label", "How to watch the Earth change");

  const years = choiceButton(PLAY_YEARS_LABEL, "play-choice__years", true);
  yearsHintEl = years.hint;
  years.btn.addEventListener("click", () => {
    closePlayChoice();
    handlers?.onYears();
    focusPlay();
  });

  const seasons = choiceButton(
    PLAY_SEASONS_LABEL,
    "play-choice__seasons",
    false
  );
  seasonsHintEl = seasons.hint;
  seasons.btn.addEventListener("click", () => {
    closePlayChoice();
    handlers?.onSeasons();
    focusPlay();
  });

  choiceEl.append(years.btn, seasons.btn);
  document.body.append(choiceEl);
  watchPlacement();

  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape" || !choiceEl || choiceEl.hidden) return;
      event.preventDefault();
      event.stopPropagation();
      closePlayChoice();
      focusPlay();
    },
    true
  );

  document.addEventListener("pointerdown", (event) => {
    if (!choiceEl || choiceEl.hidden) return;
    const target = event.target;
    if (!(target instanceof Node)) return;
    if (choiceEl.contains(target) || playButton()?.contains(target)) return;
    closePlayChoice();
  });
}

export function bindPlayStage(next: PlayStageHandlers): void {
  handlers = next;
}

export function openPlayChoice(
  months: readonly YearMonth[],
  index: number
): void {
  ensureChoice();
  hidePlayStage();
  if (!choiceEl) return;
  if (yearsHintEl) yearsHintEl.textContent = playYearsHint(months, index);
  if (seasonsHintEl) seasonsHintEl.textContent = playSeasonsHint(months, index);
  choiceEl.hidden = false;
  place(choiceEl);
  setChoiceOpen(true);
  choiceEl.querySelector<HTMLButtonElement>(".play-choice__btn")?.focus();
}

export function closePlayChoice(): void {
  if (choiceEl) choiceEl.hidden = true;
  setChoiceOpen(false);
}

export function playChoiceOpen(): boolean {
  return !!choiceEl && !choiceEl.hidden;
}

export function showPlayStage(date: string, line: string): void {
  ensureStage();
  closePlayChoice();
  clearFinishTimer();
  if (!stageEl || !dateEl || !lineEl || !againEl || !closeEl) return;
  dateEl.textContent = date;
  lineEl.textContent = line;
  againEl.hidden = true;
  closeEl.hidden = true;
  stageEl.hidden = false;
  place(stageEl);
}

export function finishPlayStage(date: string, line: string): void {
  ensureStage();
  clearFinishTimer();
  if (!stageEl || !dateEl || !lineEl || !againEl || !closeEl) return;
  dateEl.textContent = date;
  lineEl.textContent = line;
  againEl.hidden = false;
  closeEl.hidden = false;
  stageEl.hidden = false;
  place(stageEl);
  scheduleFinishHide();
}

export function hidePlayStage(): void {
  clearFinishTimer();
  if (stageEl) stageEl.hidden = true;
  if (againEl) againEl.hidden = true;
  if (closeEl) closeEl.hidden = true;
}
