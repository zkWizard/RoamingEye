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

export interface ClipOffer {
  heading: string;
  body: string;
  note: string;
}

export function clipOfferCopy(span: ClipSpan): ClipOffer {
  if (span.steps < 2) {
    return {
      heading: "Save video",
      body: `${span.title} is a single picture, so there is no time lapse to save.`,
      note: "",
    };
  }
  const length = clipLengthPhrase(span.steps);
  const spoken = length.charAt(0).toUpperCase() + length.slice(1);
  return {
    heading: "Save video",
    body: `A short video of ${span.title}, from ${span.fromLabel} to ${span.toLabel}.`,
    note: `${spoken}, one picture at a time. It can take longer while the pictures load.`,
  };
}

export type ClipPhase =
  "recording" | "saved" | "cancelled" | "unsupported" | "failed" | "busy";

export function clipStatusCopy(phase: ClipPhase, month = ""): string {
  switch (phase) {
    case "recording":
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
