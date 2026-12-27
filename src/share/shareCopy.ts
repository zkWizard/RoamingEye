/**
 * Everyday words and links for the Share this view sheet.
 * Kept free of the DOM so the unit tests can pin every string.
 */

import {
  clipPostcardLine,
  defaultPostcardTitle,
  friendlyPostcardDate,
  postcardSubtitle,
  POSTCARD_TITLE_MAX,
} from "../postcard/postcardMeta";

/**
 * Camera distance, in Earth radii, at which the whole disc still fills
 * the view. Farther out, a share title stays "Earth".
 */
export const SHARE_WHOLE_EARTH_DISTANCE = 2.2;

/** A close place view uses a wide preview. A whole globe keeps the square crop. */
export function sharePreviewUsesWideCrop(cameraDistance: number): boolean {
  return cameraDistance < SHARE_WHOLE_EARTH_DISTANCE;
}

/** A city close-up fills the card. A wider place view keeps more of the land. */
export function sharePreviewUsesCloseCrop(cameraDistance: number): boolean {
  return cameraDistance < 1.2;
}

/** Firm wait for the camera before the first share picture. */
export const SHARE_SETTLE_MS = 4000;

/** The close photo can keep sharpening this long after the first picture. */
export const SHARE_REFRESH_MS = 20000;

export const SHARE_SHEET_HEADING = "Share this view";
export const COPY_LINK_LABEL = "Copy link";
export const LINK_COPIED_LABEL = "Link copied!";
export const SAVE_POSTCARD_LABEL = "Save postcard";
export const POSTCARD_SAVED_LABEL = "Postcard saved";
export const SHARE_ON_X_LABEL = "Share on X";
export const NATIVE_SHARE_LABEL = "Share with your phone";
export const LINK_FIELD_LABEL = "This view's link";
export const PREVIEW_WAIT_LABEL = "Making a picture of this view...";
export const PREVIEW_FALLBACK_LABEL =
  "The picture is still loading. You can still copy the link.";
export const COPY_BLOCKED_LABEL =
  "Couldn't copy the link. Copy it from the box below.";
export const SAVE_FAILED_LABEL = "Couldn't save the postcard. Try again.";

const PUBLIC_HOST = "roamingeye.org";

/** Plain layer and date line, such as "Satellite photo, Dec 20, 2026". */
export function shareViewSummary(layerName: string, dateLabel: string): string {
  return postcardSubtitle(layerName, dateLabel);
}

/**
 * Title for the sheet, the saved postcard, and the X caption.
 * A searched place always wins. A zoomed-out globe stays "Earth".
 * A closer view can name the place or ocean under the camera.
 */
export function shareViewTitle(input: {
  searchedPlace?: string | null;
  regionName?: string | null;
  oceanName?: string | null;
  cameraDistance: number;
}): string {
  const searched = clipPostcardLine(
    input.searchedPlace ?? "",
    POSTCARD_TITLE_MAX
  );
  if (searched) return searched;
  if (input.cameraDistance >= SHARE_WHOLE_EARTH_DISTANCE) return "Earth";
  return defaultPostcardTitle({
    regionName: input.regionName,
    oceanName: input.oceanName,
  });
}

/**
 * A short everyday caption for X. Place, Earth view, and date stay in
 * words a first visit can read out loud.
 */
export function shareViewCaption(input: {
  place: string;
  layerName: string;
  dateLabel: string;
}): string {
  const place = clipPostcardLine(input.place, POSTCARD_TITLE_MAX) || "Earth";
  const summary = shareViewSummary(input.layerName, input.dateLabel);
  if (place === "Earth") return `Look at Earth from space. ${summary}`;
  return `Look at ${place} from space. ${summary}`;
}

/** Keep a shared view on the public site, with the same hash. */
export function publicViewShareUrl(url: string): string {
  try {
    const parsed = new URL(url, `https://${PUBLIC_HOST}/`);
    parsed.protocol = "https:";
    parsed.hostname = PUBLIC_HOST;
    parsed.port = "";
    return parsed.href;
  } catch {
    return url;
  }
}

/** Prefilled X composer with the caption and the public view link. */
export function xShareIntentUrl(text: string, url: string): string {
  const params = new URLSearchParams();
  const caption = text.replace(/\s+/g, " ").trim();
  if (caption) params.set("text", caption);
  params.set("url", publicViewShareUrl(url));
  return `https://x.com/intent/tweet?${params.toString()}`;
}

/** Friendly date for the sheet when the timeline already named the day. */
export function shareViewDate(dateLabel: string): string {
  return friendlyPostcardDate(dateLabel);
}
