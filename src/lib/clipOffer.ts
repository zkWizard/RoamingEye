/**
 * Plain words for the Save video sheet (ui/ReaderSheets.ts).
 *
 * The numbers match the playback the recorder actually runs: each picture
 * holds for the timeline's usual beat, with a short rest at each end.
 * Imagery that is still loading can make a real save longer, and the
 * sentence says so.
 */

/** How long each picture stays once it has arrived. Matches TimePlayer. */
export const CLIP_FRAME_MS = 220;
/** Quiet moment on the first picture before the months start. */
export const CLIP_HOLD_START_MS = 800;
/** Quiet moment on the last picture before the file is saved. */
export const CLIP_HOLD_END_MS = 1600;
/** A short circle around the spot on screen. */
export const ORBIT_CLIP_MS = 10_000;

export type ClipChoiceId = "years" | "orbit";

export interface ClipSpan {
  title: string;
  fromLabel: string;
  toLabel: string;
  /** Pictures that will play, including the first and the last. */
  steps: number;
}

export interface ClipRangeInput {
  length: number;
  index: number;
  /** Where play restarts when the bar is already on the last picture. */
  restartFrom: number;
  /** A single picture (land shape, or a one-day photo) has nothing to play. */
  still: boolean;
}

export function clipRange(input: ClipRangeInput): {
  from: number;
  to: number;
  steps: number;
} {
  const length = Math.max(0, Math.floor(input.length));
  if (input.still || length < 2) return { from: 0, to: 0, steps: 1 };
  const to = length - 1;
  const index = Math.min(to, Math.max(0, Math.floor(input.index)));
  const restart = Math.min(to, Math.max(0, Math.floor(input.restartFrom)));
  const from = index >= to ? restart : index;
  return { from, to, steps: to - from + 1 };
}

/** 0 at the first picture, 1 at the last. A single picture is already done. */
export function clipProgressFraction(
  index: number,
  from: number,
  to: number
): number {
  if (to <= from) return 1;
  const t = (index - from) / (to - from);
  if (t < 0) return 0;
  if (t > 1) return 1;
  return t;
}

/** A spoken length. "About" covers the extra time while pictures load. */
export function clipLengthPhrase(steps: number): string {
  const pictures = Math.max(1, Math.floor(steps));
  const ms =
    CLIP_HOLD_START_MS +
    CLIP_HOLD_END_MS +
    Math.max(0, pictures - 1) * CLIP_FRAME_MS;
  const seconds = Math.max(1, Math.round(ms / 1000));
  if (seconds < 55) return `about ${seconds} seconds`;
  const minutes = Math.max(1, Math.round(seconds / 60));
  return minutes === 1 ? "about a minute" : `about ${minutes} minutes`;
}

export function orbitLengthPhrase(): string {
  const seconds = Math.max(1, Math.round(ORBIT_CLIP_MS / 1000));
  return `about ${seconds} seconds`;
}

/** Whole-Earth views stay "Earth". A closer view can keep a searched name. */
export function clipPlaceLabel(input: {
  searched?: string | null;
  region?: string | null;
  wholeEarth: boolean;
}): string {
  if (input.wholeEarth) return "Earth";
  const searched = (input.searched ?? "").replace(/\s+/g, " ").trim();
  if (searched) return searched;
  const region = (input.region ?? "").replace(/\s+/g, " ").trim();
  return region || "Earth";
}

function angleDeg(
  aLat: number,
  aLon: number,
  bLat: number,
  bLon: number
): number {
  const toRad = Math.PI / 180;
  const p1 = aLat * toRad;
  const p2 = bLat * toRad;
  const dLon = (bLon - aLon) * toRad;
  const cosine =
    Math.sin(p1) * Math.sin(p2) + Math.cos(p1) * Math.cos(p2) * Math.cos(dLon);
  return Math.acos(Math.min(1, Math.max(-1, cosine))) / toRad;
}

/**
 * A searched name stays on the clip only while that place is still near
 * the middle of the view. After a pan, the region name is the honest one.
 */
export function clipSearchedName(input: {
  name?: string | null;
  placeLat?: number | null;
  placeLon?: number | null;
  aimLat: number;
  aimLon: number;
  cameraDistance: number;
}): string {
  const name = (input.name ?? "").replace(/\s+/g, " ").trim();
  if (!name) return "";
  if (
    input.placeLat == null ||
    input.placeLon == null ||
    !Number.isFinite(input.placeLat) ||
    !Number.isFinite(input.placeLon)
  ) {
    return name;
  }
  const half = Math.min(80, Math.max(4, (input.cameraDistance - 1) * 28));
  const away = angleDeg(
    input.placeLat,
    input.placeLon,
    input.aimLat,
    input.aimLon
  );
  return away <= half ? name : "";
}

/**
 * The date a Save video clip should print. A satellite photo uses the day
 * the page is showing. A close photo with no single day leaves the date off.
 * A month view keeps the timeline label.
 */
export function clipDateLabel(input: {
  photoDate?: string | null;
  monthLabel: string;
  photoView?: boolean;
}): string {
  const photo = (input.photoDate ?? "").replace(/\s+/g, " ").trim();
  if (photo) return photo;
  if (input.photoView) return "";
  return input.monthLabel.replace(/\s+/g, " ").trim();
}

/** The source line for a Save video clip. Story clips keep their own cite. */
export function clipCiteLabel(input: {
  todayEarth: boolean;
  photo: boolean;
  closePhoto: boolean;
  studyClose: boolean;
  layerCite: string;
}): string {
  if (input.todayEarth && !input.closePhoto) return "NASA GIBS true colour";
  if (input.photo || input.closePhoto) {
    return input.studyClose
      ? "NASA, Sentinel-2 and Landsat"
      : "Esri, Maxar, and others";
  }
  return input.layerCite.replace(/\s+/g, " ").trim();
}

export function clipCaptionLine(
  place: string,
  view: string,
  date: string
): string {
  return [place, view, date]
    .map((part) => part.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join(", ");
}

export interface ClipChoice {
  id: ClipChoiceId;
  label: string;
  detail: string;
}

export interface ClipOfferInput {
  place: string;
  view: string;
  date: string;
  still: boolean;
  daily: boolean;
  canOrbit: boolean;
  wholeEarth?: boolean;
  span: ClipSpan;
}

export interface ClipOffer {
  heading: string;
  body: string;
  note: string;
  choices: ClipChoice[];
}

export function clipHasHistory(span: ClipSpan, still: boolean): boolean {
  return !still && span.steps >= 2;
}

export function clipChoices(input: ClipOfferInput): ClipChoice[] {
  const choices: ClipChoice[] = [];
  if (clipHasHistory(input.span, input.still)) {
    const years = input.daily ? "Play the recent days" : "Play over the years";
    choices.push({
      id: "years",
      label: years,
      detail: `${input.view} from ${input.span.fromLabel} to ${input.span.toLabel}. ${sentenceCase(clipLengthPhrase(input.span.steps))}.`,
    });
  }
  if (input.canOrbit) {
    const whole = input.wholeEarth === true || input.place === "Earth";
    choices.push({
      id: "orbit",
      label: whole ? "Turn the Earth" : "Circle this spot",
      detail: whole
        ? `A short turn of the Earth. ${sentenceCase(orbitLengthPhrase())}.`
        : `A short turn around ${input.place}. ${sentenceCase(orbitLengthPhrase())}.`,
    });
  }
  return choices;
}

export function clipOfferCopy(input: ClipOfferInput): ClipOffer {
  const choices = clipChoices(input);
  if (!clipHasHistory(input.span, input.still)) {
    const whole = input.wholeEarth === true || input.place === "Earth";
    const orbitNote = input.canOrbit
      ? whole
        ? "You can still turn the Earth."
        : "You can still circle this spot."
      : "Turning stays off while reduced motion is on.";
    return {
      heading: "Save video",
      body: `${input.view} has no history to play.`,
      note: orbitNote,
      choices,
    };
  }
  return {
    heading: "Save video",
    body: `Make a short video of ${input.place}.`,
    note: "The video saves to your downloads.",
    choices,
  };
}

function sentenceCase(text: string): string {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export type ClipPhase =
  "recording" | "saved" | "cancelled" | "unsupported" | "failed" | "busy";

export function clipStatusCopy(
  phase: ClipPhase,
  month = "",
  choice: ClipChoiceId | "" = "",
  wholeEarth = false
): string {
  switch (phase) {
    case "recording":
      if (choice === "orbit") {
        return wholeEarth ? "Turning the Earth" : "Circling this spot";
      }
      return month ? `Playing ${month}` : "Starting the video";
    case "saved":
      return "Saved. The video is in your downloads.";
    case "cancelled":
      return "Stopped. Nothing was saved.";
    case "unsupported":
      return "This browser can't save a video. Chrome, Edge, Firefox, and Safari can.";
    case "failed":
      return "The video didn't save. Try again.";
    case "busy":
      return "A video is already being saved.";
  }
}

export const CLIP_MAKE_ANOTHER = "Make another";
export const CLIP_TRY_AGAIN = "Try again";

export function clipAgainLabel(phase: ClipPhase): string {
  if (phase === "cancelled" || phase === "failed") return CLIP_TRY_AGAIN;
  return CLIP_MAKE_ANOTHER;
}
