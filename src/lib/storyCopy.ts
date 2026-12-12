/**
 * Words and button rules for a story card. Pure, so the card and the tests
 * share one reading of "Step 2 of 5" and of which control is quiet.
 */

export type StoryPhase = "playing" | "paused" | "ended";

/** "Step 2 of 5". `index` is the stop on screen, starting at 0. */
export function storyStepLabel(index: number, count: number): string {
  const total = Math.max(1, Math.floor(Number.isFinite(count) ? count : 1));
  const raw = Math.floor(Number.isFinite(index) ? index : 0) + 1;
  const step = Math.min(total, Math.max(1, raw));
  return `Step ${step} of ${total}`;
}

export interface StoryTransport {
  backDisabled: boolean;
  nextDisabled: boolean;
  pauseLabel: "Pause" | "Resume";
  pauseTitle: string;
}

/**
 * Back is quiet on the first stop and while the tour is held for a
 * recording or has finished. Next and Pause follow the same lock.
 * Resume is the label only while the tour is paused.
 */
export function storyTransportState(input: {
  stopIndex: number;
  phase: StoryPhase;
  recording: boolean;
}): StoryTransport {
  const locked = input.recording || input.phase === "ended";
  const paused = input.phase === "paused";
  return {
    backDisabled: locked || input.stopIndex <= 0,
    nextDisabled: locked,
    pauseLabel: paused ? "Resume" : "Pause",
    pauseTitle: paused ? "Resume the tour" : "Pause the tour",
  };
}

const DASH = /[\u2014\u2013]/;
const DATASET_CODE =
  /\b(MODIS|VIIRS|GIBS|NDVI|EVI|GLDAS|IMERG|WMTS|MCD\d+|MYD\d+|AOT)\b/;

/** Empty when a line is everyday words. A dash or a dataset code is named. */
export function storyLineProblems(line: string): string[] {
  const problems: string[] = [];
  if (DASH.test(line)) problems.push("dash");
  if (DATASET_CODE.test(line)) problems.push("code");
  return problems;
}
