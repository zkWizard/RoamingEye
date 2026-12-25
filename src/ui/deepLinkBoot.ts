/**
 * Open a shared tour or wonder after the first globe. The hash is read
 * here so the first script does not have to start those experiences.
 */

import { decodeViewState } from "../lib/viewState";

let opened = false;
let listening = false;

export function openLinkedExperience(): void {
  openFromHash(false);
  if (listening) return;
  listening = true;
  window.addEventListener("hashchange", () => {
    openFromHash(true);
  });
}

function openFromHash(fromChange: boolean): void {
  if (!fromChange && opened) return;
  opened = true;
  const view = decodeViewState(window.location.hash);
  if (view.tour) {
    document.querySelector<HTMLButtonElement>("#tours-open")?.click();
    return;
  }
  if (view.wonder) {
    document.documentElement.dataset.openWonder = "1";
    document.querySelector<HTMLButtonElement>("#surprise-me")?.click();
  }
}
