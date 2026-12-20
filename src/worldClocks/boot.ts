/**
 * Wire World clocks. The panel and city catalog load on the first open
 * so the first globe script stays small.
 */

import type { WorldClocksHandle, WorldClocksHost } from "./panel";

let hostRef: WorldClocksHost | undefined;
let panel: Promise<WorldClocksHandle> | undefined;
let pendingCity: string | undefined;
let pendingOpen = false;

function loadPanel(): Promise<WorldClocksHandle> {
  panel ??= import("./panel").then(({ mountWorldClocksPanel }) => {
    if (!hostRef) {
      throw new Error("World clocks opened before the globe was ready");
    }
    return mountWorldClocksPanel(hostRef);
  });
  return panel;
}

export function mountWorldClocks(host: WorldClocksHost): void {
  hostRef = host;
  document
    .querySelector("#world-clocks-link")
    ?.addEventListener("click", () => {
      void openWorldClocks();
    });
  if (pendingOpen) {
    const city = pendingCity;
    pendingOpen = false;
    pendingCity = undefined;
    void openWorldClocks(city);
  }
}

export async function openWorldClocks(cityName?: string): Promise<void> {
  if (!hostRef) {
    pendingOpen = true;
    pendingCity = cityName;
    return;
  }
  const handle = await loadPanel();
  handle.open(cityName);
}
