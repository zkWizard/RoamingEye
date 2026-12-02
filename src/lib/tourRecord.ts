/**
 * Pure helpers for recording a cinematic tour (ui/ClipRecorder.ts draws the
 * frames; ui/StoryCard.ts shows the progress). No DOM, so the rules are
 * tested on their own.
 */

/** The small corner mark burned into a tour video. */
export const TOUR_MARK = "RoamingEye";

export interface TourProgress {
  /** 1-based shot on screen. */
  shot: number;
  count: number;
  /** How far through the tour this shot is, from 0 to 1. */
  fraction: number;
  /** "Shot 2 of 4". */
  label: string;
}

/** Where a tour is, from a 0-based shot index. */
export function tourProgress(index: number, count: number): TourProgress {
  const total = Number.isFinite(count) && count > 0 ? Math.floor(count) : 1;
  const shot = Math.min(
    total,
    Math.max(1, (Number.isFinite(index) ? Math.floor(index) : 0) + 1)
  );
  return {
    shot,
    count: total,
    fraction: shot / total,
    label: `Shot ${shot} of ${total}`,
  };
}

/**
 * Break `text` into at most `maxLines`. The last line ends with an ellipsis
 * when the rest does not fit. `widthOf` is the measured width of a sample.
 */
export function wrapCaption(
  text: string,
  widthOf: (sample: string) => number,
  room: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0 || maxLines < 1) return [];
  const lines: string[] = [];
  let i = 0;
  while (i < words.length && lines.length < maxLines) {
    let line = words[i];
    i += 1;
    while (i < words.length && widthOf(`${line} ${words[i]}`) <= room) {
      line = `${line} ${words[i]}`;
      i += 1;
    }
    lines.push(line);
  }
  if (i < words.length && lines.length > 0) {
    const last = lines.length - 1;
    lines[last] = ellipsize(`${lines[last]} ${words[i]}`, widthOf, room);
  } else if (lines.length > 0 && widthOf(lines[lines.length - 1]) > room) {
    const last = lines.length - 1;
    lines[last] = ellipsize(lines[last], widthOf, room);
  }
  return lines;
}

function ellipsize(
  text: string,
  widthOf: (sample: string) => number,
  room: number
): string {
  const mark = "…";
  if (widthOf(text) <= room) return text;
  let cut = text;
  while (cut.length > 1 && widthOf(`${cut}${mark}`) > room) {
    cut = cut.slice(0, -1);
  }
  return `${cut.trimEnd()}${mark}`;
}
