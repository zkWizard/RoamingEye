/**
 * What a view-card thumbnail should paint.
 *
 * The card's GetMap URL is ready before the element exists (see
 * `viewCardThumbnail`). The bitmap still fails sometimes: native lazy
 * loading aborts an in-flight image when the scrolling panel or the closed
 * phone sheet clips it, and that abort is an `error`. A GIBS hiccup is the
 * same event. Either way the browser paints its broken-image icon on top of
 * any background on the `<img>` itself, so the fallback has to be a box
 * behind an image we only reveal after a successful decode.
 */

export interface ThumbDecision {
  /**
   * `undefined` leaves the current `src` alone. `null` clears it so a failed
   * decode cannot stay attached. A string is the next URL to request.
   */
  src?: string | null;
  /** False keeps the `<img>` from painting, which is what hides the icon. */
  showImage: boolean;
  /** The thumbnail box is the picture (a saved map, then the legend colour). */
  fallback: boolean;
  /** Wait this long before assigning `src`. Only a retry carries one. */
  delayMs?: number;
}

/**
 * GIBS now and then answers a burst of previews with a text error instead of
 * a picture, and the browser reports that as a failed image. The burst is
 * over in a moment, so an instant retry fails the same way. Two spaced
 * retries ride it out before the gradient is shown.
 */
export const THUMB_RETRY_DELAYS_MS = [1500, 4000] as const;

/** A cache-busting retry. GIBS ignores the extra parameter. */
export function thumbRetryUrl(url: string, attempt = 1): string {
  const base = url.replace(/([?&])retry=\d+(&|$)/, (_m, lead, tail) =>
    tail === "&" ? lead : ""
  );
  const join = base.includes("?") ? "&" : "?";
  return `${base}${join}retry=${attempt}`;
}

/** No URL yet: gradient immediately, and never assign an empty `src`. */
export function initialThumb(url: string): ThumbDecision {
  if (!url) return { src: null, showImage: false, fallback: true };
  return { src: url, showImage: false, fallback: false };
}

/**
 * `failuresSoFar` is how many errors this card has already observed.
 * Each of the first two retries after a pause; the next one gives up.
 */
export function thumbOnError(
  url: string,
  failuresSoFar: number
): ThumbDecision {
  const delayMs = THUMB_RETRY_DELAYS_MS[failuresSoFar];
  if (!url || delayMs === undefined) {
    return { src: null, showImage: false, fallback: true };
  }
  return {
    src: thumbRetryUrl(url, failuresSoFar + 1),
    showImage: false,
    fallback: false,
    delayMs,
  };
}

/** A zero-width decode is a failure that did not fire `error`. */
export function thumbOnLoad(naturalWidth: number): ThumbDecision {
  if (naturalWidth > 0) return { showImage: true, fallback: false };
  return { src: null, showImage: false, fallback: true };
}
