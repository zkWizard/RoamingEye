import {
  isTheme,
  THEME_EVENT,
  THEME_STORAGE_KEY,
  type Theme,
} from "../lib/theme";
import {
  orderSettingsList,
  revealSettingsFold,
  SETTINGS_COPY,
} from "./settingsCopy";

function currentTheme(): Theme {
  const attr = document.documentElement.getAttribute("data-theme");
  return isTheme(attr) ? attr : "dark";
}

/**
 * Light and Dark inside Settings. The More menu keeps its own button.
 * Both write the same stored choice and hear {@link THEME_EVENT}.
 */
export function mountAppearance(host: HTMLElement): void {
  if (host.querySelector(".appearance-row")) {
    orderSettingsList(host);
    return;
  }

  const copy = SETTINGS_COPY.appearance;
  const row = document.createElement("div");
  row.className = "appearance-row";

  const label = document.createElement("span");
  label.className = "appearance-row__label";
  label.textContent = copy.label;

  const choices = document.createElement("div");
  choices.className = "appearance-row__choices";
  choices.setAttribute("role", "group");
  choices.setAttribute("aria-label", copy.label);

  const buttons = new Map<Theme, HTMLButtonElement>();
  for (const theme of ["light", "dark"] as const) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "appearance-choice";
    button.dataset.themeChoice = theme;
    button.textContent = theme === "light" ? copy.light : copy.dark;
    button.addEventListener("click", () => choose(theme));
    buttons.set(theme, button);
    choices.append(button);
  }

  const detail = document.createElement("p");
  detail.className = "appearance-row__detail";
  detail.textContent = copy.detail;

  const paint = (): void => {
    const theme = currentTheme();
    for (const [id, button] of buttons) {
      const on = id === theme;
      button.setAttribute("aria-pressed", String(on));
      button.title = on
        ? `${copy.label}: ${button.textContent} is on`
        : `${copy.label}: switch to ${button.textContent}`;
    }
  };

  const choose = (theme: Theme): void => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Private mode. The page still switches for this visit.
    }
    paint();
    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: theme }));
  };

  window.addEventListener(THEME_EVENT, () => paint());
  row.append(label, choices, detail);
  host.prepend(row);
  paint();
  orderSettingsList(host);
  revealSettingsFold(host);
}
