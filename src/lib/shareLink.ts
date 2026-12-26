/**
 * Share a link with the phone share sheet when the browser has one.
 * Clipboard copy is the fallback, then a prompt if copy is blocked.
 */

import { decodeViewState, encodeViewState } from "./viewState";

export type ShareLinkResult = "shared" | "copied" | "cancelled";

function pageBase(): { origin: string; pathname: string } {
  if (typeof location === "undefined") {
    return { origin: "https://roamingeye.org", pathname: "/" };
  }
  return { origin: location.origin, pathname: location.pathname };
}

export function pageShareUrl(hash: string): string {
  const clean = hash.startsWith("#") ? hash : `#${hash}`;
  const page = pageBase();
  return `${page.origin}${page.pathname}${clean}`;
}

export function tourShareUrl(id: string): string {
  return pageShareUrl(`tour=${encodeURIComponent(id)}`);
}

export function wonderShareUrl(id: string): string {
  return pageShareUrl(`wonder=${encodeURIComponent(id)}`);
}

/**
 * A tapped spot, not the camera. On a phone the globe often still sits at
 * lat 0, lon 0 after What's here opens, so the page link would name the
 * wrong place. Four decimals keep the shared point on the tapped ground.
 */
export function spotShareUrl(
  lat: number,
  lon: number,
  hash = typeof location === "undefined" ? "" : location.hash
): string {
  const state = decodeViewState(hash);
  const camera = state.camera ?? { lat, lon, alt: 1.4 };
  state.camera = { ...camera, lat, lon };
  const params = new URLSearchParams(encodeViewState(state));
  params.set("lat", lat.toFixed(4));
  params.set("lon", lon.toFixed(4));
  if (!params.has("alt")) params.set("alt", camera.alt.toFixed(2));
  return pageShareUrl(params.toString());
}

/** Show Link copied or Shared on the button, then put the old words back. */
export function flashShareLabel(
  button: HTMLElement,
  idle: string,
  result: ShareLinkResult
): void {
  if (result === "cancelled") return;
  button.textContent = result === "copied" ? "Link copied" : "Shared";
  window.setTimeout(() => {
    button.textContent = idle;
  }, 1600);
}

export async function shareOrCopy(
  url: string,
  title: string
): Promise<ShareLinkResult> {
  const share = navigator.share?.bind(navigator);
  if (share) {
    try {
      await share({ title, text: title, url });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return "cancelled";
      }
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch {
    window.prompt("Copy this link:", url);
    return "copied";
  }
}

/** Drop tour or wonder from the address bar and keep the rest of the view. */
export function clearLinkedHash(keys: readonly ("tour" | "wonder")[]): void {
  if (typeof location === "undefined") return;
  const state = decodeViewState(location.hash);
  for (const key of keys) delete state[key];
  const encoded = encodeViewState(state);
  history.replaceState(null, "", encoded ? `#${encoded}` : location.pathname);
}

export function writeLinkedHash(
  patch: { tour?: string; wonder?: string },
  drop: readonly ("tour" | "wonder")[] = []
): void {
  if (typeof location === "undefined") return;
  const state = decodeViewState(location.hash);
  for (const key of drop) delete state[key];
  if (patch.tour) state.tour = patch.tour;
  if (patch.wonder) state.wonder = patch.wonder;
  const encoded = encodeViewState(state);
  if (encoded) history.replaceState(null, "", `#${encoded}`);
}
