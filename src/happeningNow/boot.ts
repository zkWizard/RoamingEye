/**
 * Wire the Happening now button. The drawer and feed aggregator load
 * on the first press.
 */

import type { HappeningNowHandle, HappeningNowHost } from "./drawer";

export function mountHappeningNow(host: HappeningNowHost): void {
  const button = document.querySelector<HTMLButtonElement>("#happening-now");
  if (!button) return;

  let drawer: Promise<HappeningNowHandle> | undefined;
  const loadDrawer = (): Promise<HappeningNowHandle> => {
    drawer ??= import("./drawer").then(({ mountHappeningNowDrawer }) =>
      mountHappeningNowDrawer(host)
    );
    return drawer;
  };

  button.addEventListener("click", () => {
    void loadDrawer().then((handle) => {
      handle.toggle();
    });
  });
}
