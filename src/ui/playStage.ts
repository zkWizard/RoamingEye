/**
 * The Play choice and the large date a visitor sees while the timeline runs.
 * Loaded on the first Play press so the entry chunk stays small.
 */

import {
  PLAY_AGAIN_LABEL,
  PLAY_SEASONS_LABEL,
  PLAY_YEARS_LABEL,
} from "../lib/timePlay";
import "./playStage.css";

export interface PlayStageHandlers {
  onYears: () => void;
  onSeasons: () => void;
  onAgain: () => void;
}

let choiceEl: HTMLDivElement | undefined;
let stageEl: HTMLDivElement | undefined;
let dateEl: HTMLParagraphElement | undefined;
let lineEl: HTMLParagraphElement | undefined;
let againEl: HTMLButtonElement | undefined;
let handlers: PlayStageHandlers | undefined;

function dockTop(): number {
  const dock = document.querySelector("#controls");
  if (!(dock instanceof HTMLElement)) return window.innerHeight - 120;
  return dock.getBoundingClientRect().top;
}

function place(el: HTMLElement): void {
  const gap = 12;
  const bottom = Math.max(gap, window.innerHeight - dockTop() + gap);
  el.style.bottom = `${bottom}px`;
}

function ensureStage(): void {
  if (stageEl) return;
  stageEl = document.createElement("div");
  stageEl.className = "play-stage";
  stageEl.hidden = true;
  stageEl.setAttribute("aria-live", "polite");

  dateEl = document.createElement("p");
  dateEl.className = "play-stage__date";
  lineEl = document.createElement("p");
  lineEl.className = "play-stage__line";
  againEl = document.createElement("button");
  againEl.type = "button";
  againEl.className = "play-stage__again";
  againEl.textContent = PLAY_AGAIN_LABEL;
  againEl.hidden = true;
  againEl.addEventListener("click", () => handlers?.onAgain());

  stageEl.append(dateEl, lineEl, againEl);
  document.body.append(stageEl);
}

function ensureChoice(): void {
  if (choiceEl) return;
  choiceEl = document.createElement("div");
  choiceEl.className = "play-choice";
  choiceEl.hidden = true;
  choiceEl.setAttribute("role", "dialog");
  choiceEl.setAttribute("aria-label", "How to watch the Earth change");

  const years = document.createElement("button");
  years.type = "button";
  years.className = "play-choice__btn is-default";
  years.textContent = PLAY_YEARS_LABEL;
  years.addEventListener("click", () => {
    closePlayChoice();
    handlers?.onYears();
  });

  const seasons = document.createElement("button");
  seasons.type = "button";
  seasons.className = "play-choice__btn";
  seasons.textContent = PLAY_SEASONS_LABEL;
  seasons.addEventListener("click", () => {
    closePlayChoice();
    handlers?.onSeasons();
  });

  choiceEl.append(years, seasons);
  document.body.append(choiceEl);

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !choiceEl || choiceEl.hidden) return;
    event.preventDefault();
    closePlayChoice();
  });
}

export function bindPlayStage(next: PlayStageHandlers): void {
  handlers = next;
}

export function openPlayChoice(): void {
  ensureChoice();
  hidePlayStage();
  if (!choiceEl) return;
  choiceEl.hidden = false;
  place(choiceEl);
  choiceEl.querySelector<HTMLButtonElement>(".play-choice__btn")?.focus();
}

export function closePlayChoice(): void {
  if (choiceEl) choiceEl.hidden = true;
}

export function playChoiceOpen(): boolean {
  return !!choiceEl && !choiceEl.hidden;
}

export function showPlayStage(date: string, line: string): void {
  ensureStage();
  closePlayChoice();
  if (!stageEl || !dateEl || !lineEl || !againEl) return;
  dateEl.textContent = date;
  lineEl.textContent = line;
  againEl.hidden = true;
  stageEl.hidden = false;
  place(stageEl);
}

export function updatePlayStage(date: string, line: string): void {
  if (!stageEl || stageEl.hidden || !dateEl || !lineEl) return;
  dateEl.textContent = date;
  lineEl.textContent = line;
  place(stageEl);
}

export function finishPlayStage(date: string, line: string): void {
  ensureStage();
  if (!stageEl || !dateEl || !lineEl || !againEl) return;
  dateEl.textContent = date;
  lineEl.textContent = line;
  againEl.hidden = false;
  stageEl.hidden = false;
  place(stageEl);
}

export function hidePlayStage(): void {
  if (stageEl) stageEl.hidden = true;
  if (againEl) againEl.hidden = true;
}
