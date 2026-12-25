/**
 * Open a shared tour or wonder after the first globe. The hash is read
 * here so the first script does not have to start those experiences.
 */

import { decodeViewState } from "../lib/viewState";

let opened = false;

export function openLinkedExperience(): void {
  if (opened) return;
  opened = true;
  const view = decodeViewState(window.location.hash);
  if (view.tour) {
    document.querySelector<HTMLButtonElement>("#tours-open")?.click();
    return;
  }
  if (view.wonder) {
    document.querySelector<HTMLButtonElement>("#surprise-me")?.click();
  }
}
