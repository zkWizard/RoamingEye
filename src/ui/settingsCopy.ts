/**
 * Words for the Settings fold. Kept here so the buttons, the tooltips, and
 * the tests share one sentence, and so a first visit never meets a raw term.
 */

export const SETTINGS_COPY = {
  appearance: {
    label: "Appearance",
    detail: "Light page or dark page.",
    light: "Light",
    dark: "Dark",
  },
  sunlight: {
    label: "Day and night sunlight",
    detail: "Daylight, twilight, and night on the photo",
  },
  maps: {
    label: "Sunlight on the maps",
    detail: "A darker night on colour maps. Off keeps that night lighter",
  },
  sky: {
    label: "Sky glow",
    detail: "A soft blue edge where the air meets space",
  },
  sharp: {
    label: "Clearer close-up",
    detail: "A sharper picture when you move in close",
  },
  picture: {
    label: "How the picture looks",
    note: "Shows in the shared link, the saved picture, and the video.",
  },
  film: {
    label: "Film look",
    detail: "A soft glow, darker corners, and a little texture",
    on: "Film look on",
    off: "Film look off",
  },
} as const;

/** Top to bottom inside Settings, after the fold is opened. */
const SETTINGS_ORDER = [
  "appearance",
  "real-light",
  "science-light",
  "looks",
  "hd",
  "atmosphere",
] as const;

export function settingsRank(kind: string): number {
  const index = SETTINGS_ORDER.indexOf(kind as (typeof SETTINGS_ORDER)[number]);
  return index < 0 ? SETTINGS_ORDER.length : index;
}

function settingsKind(el: Element): string {
  if (el.classList.contains("appearance-row")) return "appearance";
  if (
    el.classList.contains("look-row") ||
    el.classList.contains("look-panel")
  ) {
    return "looks";
  }
  return el.getAttribute("data-overlay") ?? "";
}

/** Put Appearance, sunlight, picture styles, and the globe switches in order. */
export function orderSettingsList(list: HTMLElement): void {
  const nodes = [...list.children];
  nodes.sort(
    (a, b) => settingsRank(settingsKind(a)) - settingsRank(settingsKind(b))
  );
  for (const node of nodes) list.append(node);
}

/** Slide the open Settings heading to the top of the scrolling panel. */
export function revealSettingsFold(from: HTMLElement): void {
  const details = from.closest("details");
  const body = from.closest(".toolbar__body");
  if (
    !(details instanceof HTMLDetailsElement) ||
    !(body instanceof HTMLElement)
  ) {
    return;
  }
  if (!details.open) return;
  const summary = details.querySelector("summary");
  if (!summary) return;
  const delta =
    summary.getBoundingClientRect().top - body.getBoundingClientRect().top;
  body.scrollTop += delta;
}
