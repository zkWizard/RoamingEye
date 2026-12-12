import { describe, expect, it } from "vitest";
import { SCENES } from "./scenes";
import { STORIES } from "./stories";
import {
  storyLineProblems,
  storyStepLabel,
  storyTransportState,
} from "./storyCopy";

describe("storyStepLabel", () => {
  it("names the stop in plain words", () => {
    expect(storyStepLabel(0, 4)).toBe("Step 1 of 4");
    expect(storyStepLabel(1, 5)).toBe("Step 2 of 5");
    expect(storyStepLabel(3, 4)).toBe("Step 4 of 4");
  });

  it("stays inside a real tour when the count is odd", () => {
    expect(storyStepLabel(-1, 4)).toBe("Step 1 of 4");
    expect(storyStepLabel(9, 4)).toBe("Step 4 of 4");
    expect(storyStepLabel(0, 0)).toBe("Step 1 of 1");
  });
});

describe("storyTransportState", () => {
  it("quiets Back on the first stop and keeps Next ready", () => {
    const state = storyTransportState({
      stopIndex: 0,
      phase: "playing",
      recording: false,
    });
    expect(state.backDisabled).toBe(true);
    expect(state.nextDisabled).toBe(false);
    expect(state.pauseLabel).toBe("Pause");
    expect(state.pauseTitle).toBe("Pause the tour");
  });

  it("opens Back on a later stop and says Resume while paused", () => {
    const state = storyTransportState({
      stopIndex: 1,
      phase: "paused",
      recording: false,
    });
    expect(state.backDisabled).toBe(false);
    expect(state.nextDisabled).toBe(false);
    expect(state.pauseLabel).toBe("Resume");
    expect(state.pauseTitle).toBe("Resume the tour");
  });

  it("locks Back and Next when the tour has finished or is recording", () => {
    for (const input of [
      { stopIndex: 2, phase: "ended" as const, recording: false },
      { stopIndex: 2, phase: "playing" as const, recording: true },
    ]) {
      const state = storyTransportState(input);
      expect(state.backDisabled).toBe(true);
      expect(state.nextDisabled).toBe(true);
    }
  });
});

describe("story words", () => {
  const lines = [
    ...STORIES.flatMap((story) => [story.title, story.blurb]),
    ...SCENES.flatMap((scene) =>
      scene.keyframes.map((frame) => frame.caption.text)
    ),
  ];

  it("stay in everyday words, with no dash and no dataset code", () => {
    for (const line of lines) {
      expect(storyLineProblems(line), line).toEqual([]);
      expect(line.length).toBeGreaterThan(0);
    }
  });
});
