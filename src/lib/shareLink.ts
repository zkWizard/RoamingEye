/**
 * Share a link with the phone share sheet when the browser has one.
 * Clipboard copy is the fallback, then a prompt if copy is blocked.
 * Desktop stays on the clipboard so a share sheet does not dim the page.
 */

import { decodeViewState, encodeViewState } from "./viewState";

export type ShareLinkResult = "shared" | "copied" | "cancelled" | "prompted";

const TOUCH_SHARE_QUERY = "(max-width: 540px), (pointer: coarse)";

function pageBase(): { origin: string; pathname: string; search: string } {
  if (typeof location === "undefined") {
    return {
      origin: "https://roamingeye.org",
      pathname: "/",
      search: "",
    };
  }
  return {
    origin: location.origin,
    pathname: location.pathname,
    search: location.search,
  };
}

/** Keep the page query string, the same way a copied view link should. */
export function withPageSearch(url: string): string {
  const page = pageBase();
  if (!page.search) return url;
  try {
    const next = new URL(url, `${page.origin}${page.pathname}${page.search}`);
    if (!next.search) next.search = page.search;
    return next.href;
  } catch {
    return url;
  }
}

export function pageShareUrl(hash: string): string {
  const clean = hash.startsWith("#") ? hash : `#${hash}`;
  const page = pageBase();
  return `${page.origin}${page.pathname}${page.search}${clean}`;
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

function isAbort(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name: unknown }).name === "AbortError"
  );
}

/** True on a phone or other touch screen that can open the share sheet. */
export function canNativeShare(): boolean {
  if (typeof navigator === "undefined") return false;
  if (typeof navigator.share !== "function") return false;
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return false;
  }
  return window.matchMedia(TOUCH_SHARE_QUERY).matches;
}

export function pngShareFile(blob: Blob, filename: string): File {
  return new File([blob], filename, { type: "image/png" });
}

/** True when this phone can share the postcard PNG through the share sheet. */
export function canSharePngFile(file: File): boolean {
  if (!canNativeShare()) return false;
  if (typeof navigator.canShare !== "function") return false;
  try {
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

export async function sharePngFile(
  blob: Blob,
  filename: string,
  title: string
): Promise<ShareLinkResult | "unsupported"> {
  const file = pngShareFile(blob, filename);
  if (!canSharePngFile(file) || typeof navigator.share !== "function") {
    return "unsupported";
  }
  try {
    await navigator.share({ files: [file], title, text: title });
    return "shared";
  } catch (error) {
    if (isAbort(error)) return "cancelled";
    return "unsupported";
  }
}

/** Show Link copied or Shared on the button, then put the old words back. */
export function flashShareLabel(
  button: HTMLElement,
  idle: string,
  result: ShareLinkResult
): void {
  if (result === "cancelled") return;
  button.textContent = result === "shared" ? "Shared" : "Link copied";
  window.setTimeout(() => {
    button.textContent = idle;
  }, 1600);
}

export async function shareOrCopy(
  url: string,
  title: string
): Promise<ShareLinkResult> {
  const href = withPageSearch(url);
  if (canNativeShare()) {
    try {
      await navigator.share({ title, text: title, url: href });
      return "shared";
    } catch (error) {
      if (isAbort(error)) return "cancelled";
    }
  }
  try {
    await navigator.clipboard.writeText(href);
    return "copied";
  } catch {
    window.prompt("Copy this link:", href);
    return "prompted";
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
