import type { DayNightHost } from "./dayNightPanel";

/**
 * One-tap Day and Night control. The strip and the city helper load on the
 * first press, not with the first globe.
 */

let host: DayNightHost | null = null;
let loading: Promise<typeof import("./dayNightPanel")> | null = null;

function loadPanel(): Promise<typeof import("./dayNightPanel")> {
  loading ??= import("./dayNightPanel");
  return loading;
}

async function withPanel(
  run: (panel: typeof import("./dayNightPanel")) => void
): Promise<void> {
  const panel = await loadPanel();
  if (host) panel.bindDayNightHost(host);
  run(panel);
}

export function bootDayNight(next: DayNightHost): void {
  host = next;
  const button = document.querySelector("#day-night-toggle");
  if (button instanceof HTMLButtonElement) {
    button.addEventListener("click", () => {
      void withPanel((panel) => panel.toggleDayNight());
    });
  }
}

export function openDayNightFromSearch(): void {
  void withPanel((panel) => panel.openDayNight());
}
