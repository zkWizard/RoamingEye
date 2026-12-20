/**
 * Wire the Wonders button. The pins, list, and card load on the first
 * press so the first globe script stays small.
 */

import { WONDERS_COPY } from "./copy";
import type { WonderLayerHandle, WonderLayerHost } from "./layer";

export function mountWondersLayer(host: WonderLayerHost): void {
  let toggle = document.querySelector<HTMLButtonElement>("#wonders-toggle");
  if (!toggle) {
    toggle = document.createElement("button");
    toggle.type = "button";
    toggle.id = "wonders-toggle";
    toggle.className = "wonders-toggle is-parked";
    toggle.textContent = WONDERS_COPY.toggle;
    toggle.setAttribute("aria-pressed", "false");
    toggle.setAttribute("aria-label", WONDERS_COPY.toggleOff);
    document.getElementById("app")?.append(toggle);
  }

  let layer: Promise<WonderLayerHandle> | undefined;
  const load = (): Promise<WonderLayerHandle> => {
    layer ??= import("./layer").then(({ mountWonderLayer }) =>
      mountWonderLayer(host)
    );
    return layer;
  };

  toggle.addEventListener("click", () => {
    void load().then((handle) => {
      handle.toggle();
    });
  });
}
