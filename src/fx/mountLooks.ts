import type { WebGLRenderer } from "three";
import { mountAppearance } from "../ui/appearanceControl";
import {
  orderSettingsList,
  revealSettingsFold,
  SETTINGS_COPY,
} from "../ui/settingsCopy";
import { LookCompositor } from "./compositor";
import { LOOKS, lookLabel, type LookId } from "./looks";

export interface LookHandle {
  present(draw: (renderer: WebGLRenderer) => void): void;
  applyLook(id: LookId): void;
  setCinematic(on: boolean): void;
  openPicker(): void;
  dispose(): void;
}

interface ControlSet {
  buttons: HTMLButtonElement[];
  finish: HTMLButtonElement;
}

/**
 * The look controls, and the pass behind them. One set lives in Settings.
 * The same choices open from Picture style, with a small preview on each.
 */
export function mountLooks(options: {
  renderer: WebGLRenderer;
  host: HTMLElement | null;
  initial: LookId;
  cinematic: boolean;
  onChange: (id: LookId, cinematic: boolean) => void;
  announce?: (message: string) => void;
}): LookHandle {
  const compositor = new LookCompositor(options.renderer);
  let current = options.initial;
  let cinematic = options.cinematic;
  const sets: ControlSet[] = [];
  compositor.setGrade(current, cinematic);

  const paint = (): void => {
    for (const set of sets) {
      for (const button of set.buttons) {
        button.setAttribute(
          "aria-pressed",
          String(button.dataset.look === current)
        );
      }
      set.finish.setAttribute("aria-checked", String(cinematic));
    }
    document.documentElement.dataset.look = current;
    if (cinematic) document.documentElement.dataset.finish = "cinematic";
    else delete document.documentElement.dataset.finish;
    compositor.setGrade(current, cinematic);
  };

  const commit = (): void => {
    paint();
    options.onChange(current, cinematic);
  };

  const applyLook = (id: LookId): void => {
    if (id === current) return;
    current = id;
    commit();
    options.announce?.(lookLabel(id));
  };

  const setCinematic = (on: boolean): void => {
    if (on === cinematic) return;
    cinematic = on;
    commit();
    options.announce?.(on ? SETTINGS_COPY.film.on : SETTINGS_COPY.film.off);
  };

  const buildControls = (inSettings: boolean): HTMLElement => {
    const row = document.createElement("div");
    row.className = inSettings ? "look-row look-panel" : "look-panel";
    if (inSettings) {
      const label = document.createElement("span");
      label.className = "look-row__label";
      label.textContent = SETTINGS_COPY.picture.label;
      row.append(label);
    }
    const grid = document.createElement("div");
    grid.className = "look-grid";
    grid.setAttribute("role", "group");
    grid.setAttribute("aria-label", SETTINGS_COPY.picture.label);
    const buttons: HTMLButtonElement[] = [];
    for (const look of LOOKS) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = inSettings
        ? "look-row__button look-choice"
        : "look-choice";
      button.dataset.look = look.id;
      button.setAttribute("aria-pressed", String(look.id === current));
      const swatch = document.createElement("span");
      swatch.className = `look-swatch look-swatch--${look.id}`;
      swatch.setAttribute("aria-hidden", "true");
      const name = document.createElement("span");
      name.className = "look-choice__name";
      name.textContent = look.label;
      button.append(swatch, name);
      button.addEventListener("click", () => applyLook(look.id));
      buttons.push(button);
      grid.append(button);
    }
    const finish = document.createElement("button");
    finish.type = "button";
    finish.className = "look-finish";
    finish.setAttribute("role", "switch");
    finish.setAttribute("aria-checked", String(cinematic));
    const text = document.createElement("span");
    text.className = "look-finish__text";
    const title = document.createElement("span");
    title.className = "look-finish__name";
    title.textContent = SETTINGS_COPY.film.label;
    const hint = document.createElement("span");
    hint.className = "look-finish__hint";
    hint.textContent = SETTINGS_COPY.film.detail;
    text.append(title, hint);
    finish.append(text);
    finish.addEventListener("click", () => setCinematic(!cinematic));
    row.append(grid, finish);
    sets.push({ buttons, finish });
    return row;
  };

  if (options.host) {
    mountAppearance(options.host);
    options.host.append(buildControls(true));
    orderSettingsList(options.host);
    revealSettingsFold(options.host);
  }

  const picker = document.createElement("div");
  picker.className = "look-picker";
  picker.setAttribute("role", "dialog");
  picker.setAttribute("aria-labelledby", "look-picker-title");
  picker.hidden = true;
  const head = document.createElement("div");
  head.className = "look-picker__head";
  const heading = document.createElement("h2");
  heading.id = "look-picker-title";
  heading.className = "look-picker__title";
  heading.textContent = SETTINGS_COPY.picture.label;
  const close = document.createElement("button");
  close.type = "button";
  close.className = "look-picker__close";
  close.textContent = "Close";
  head.append(heading, close);
  const note = document.createElement("p");
  note.className = "look-picker__note";
  note.textContent = SETTINGS_COPY.picture.note;
  picker.append(head, note, buildControls(false));
  const root = document.getElementById("app") ?? document.body;
  root.append(picker);

  const closePicker = (): void => {
    if (picker.hidden) return;
    picker.hidden = true;
    document.querySelector<HTMLElement>("#look-link")?.focus();
  };

  close.addEventListener("click", closePicker);
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || picker.hidden) return;
    event.preventDefault();
    closePicker();
  });
  document.addEventListener("pointerdown", (event) => {
    if (picker.hidden) return;
    const target = event.target;
    if (!(target instanceof Node)) return;
    if (picker.contains(target)) return;
    if (target instanceof Element && target.closest("#look-link")) return;
    closePicker();
  });

  paint();

  return {
    present(draw) {
      compositor.present(draw);
    },
    applyLook,
    setCinematic,
    openPicker() {
      picker.hidden = false;
      close.focus();
    },
    dispose() {
      compositor.dispose();
      picker.remove();
      delete document.documentElement.dataset.look;
      delete document.documentElement.dataset.finish;
    },
  };
}
