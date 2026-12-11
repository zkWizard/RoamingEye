import { describe, expect, it } from "vitest";
import { sceneForStory } from "../lib/scenes";
import { buildTourPath } from "../lib/tourPath";
import { STORIES, type Story } from "../lib/stories";
import {
  playScene,
  type SceneFlight,
  type ScenePlaybackHost,
  type TourPathCue,
  type TourPhase,
} from "./playScene";

function harness(story: Story, reduceMotion = false, spline = true) {
  const flights: SceneFlight[] = [];
  const paths: TourPathCue[] = [];
  const captions: string[] = [];
  const beats: number[] = [];
  const shots: Array<[number, number]> = [];
  const phases: TourPhase[] = [];
  const holds: boolean[] = [];
  const seeks: number[] = [];
  let restored = 0;
  let finished = 0;
  let pending: (() => void) | undefined;
  let onTime: ((seconds: number) => void) | undefined;
  const host: ScenePlaybackHost = {
    reduceMotion,
    applyBeat: (_story, _beat, index) => {
      beats.push(index);
    },
    caption: (text) => {
      captions.push(text);
    },
    shot: (index, count) => {
      shots.push([index, count]);
    },
    phase: (phase) => {
      phases.push(phase);
    },
    done: () => {
      finished += 1;
    },
    restore: () => {
      restored += 1;
    },
    fly: (cue) => {
      flights.push(cue);
      pending = cue.onDone;
    },
    ...(spline
      ? {
          playPath: (cue: TourPathCue, report: (seconds: number) => void) => {
            paths.push(cue);
            onTime = report;
            pending = cue.onDone;
          },
          holdPath: (held: boolean) => {
            holds.push(held);
          },
          seekPath: (seconds: number) => {
            seeks.push(seconds);
            onTime?.(seconds);
            if (seconds >= cueDuration(paths[0])) pending?.();
          },
        }
      : {}),
  };
  const playback = playScene(story, host);
  return {
    flights,
    paths,
    captions,
    beats,
    shots,
    phases,
    holds,
    seeks,
    restored: () => restored,
    finished: () => finished,
    advance: () => pending?.(),
    at: (seconds: number) => onTime?.(seconds),
    playback,
  };
}

function cueDuration(cue: TourPathCue | undefined): number {
  return cue?.duration ?? Number.POSITIVE_INFINITY;
}

describe("playScene spline", () => {
  const story = STORIES[0];
  const scene = sceneForStory(story.id);
  if (!scene) throw new Error("missing scene");
  const path = buildTourPath(scene.keyframes);

  it("plays one spline and opens on the first shot", () => {
    const run = harness(story);
    expect(run.flights).toHaveLength(0);
    expect(run.paths).toHaveLength(1);
    expect(run.paths[0].knots).toEqual(path.knots);
    expect(run.paths[0].duration).toBe(path.duration);
    expect(run.paths[0].frames[1]).toEqual(path.frames[1]);
    expect(run.captions).toEqual([scene.keyframes[0].caption.text]);
    expect(run.beats).toEqual([0]);
    expect(run.phases[0]).toBe("playing");
    expect(run.shots).toEqual([[0, scene.keyframes.length]]);
  });

  it("changes the caption, layer, and month when the camera arrives", () => {
    const run = harness(story);
    run.at(path.knots[1] - 0.05);
    expect(run.beats).toEqual([0]);
    run.at(path.knots[1]);
    expect(run.captions[1]).toBe(scene.keyframes[1].caption.text);
    expect(run.beats).toEqual([0, 1]);
    run.at(path.knots[path.knots.length - 1]);
    expect(run.beats[run.beats.length - 1]).toBe(scene.keyframes.length - 1);
    expect(run.finished()).toBe(0);
  });

  it("pauses, resumes, and skips to the next shot", () => {
    const run = harness(story);
    run.playback.pause();
    expect(run.playback.paused).toBe(true);
    expect(run.holds).toEqual([true]);
    expect(run.phases).toContain("paused");
    run.playback.pause();
    expect(run.holds).toEqual([true]);
    run.playback.resume();
    expect(run.playback.paused).toBe(false);
    expect(run.holds).toEqual([true, false]);

    expect(run.playback.skip()).toBe(true);
    expect(run.seeks).toEqual([path.knots[1]]);
    expect(run.beats).toEqual([0, 1]);
    expect(run.finished()).toBe(0);

    expect(run.playback.back()).toBe(true);
    expect(run.seeks).toEqual([path.knots[1], path.knots[0]]);
    expect(run.beats).toEqual([0, 1, 0]);
    expect(run.playback.back()).toBe(false);
    expect(run.seeks).toEqual([path.knots[1], path.knots[0]]);
  });

  it("finishes once when the path lands, and skip on the last shot ends it", () => {
    const run = harness(story);
    const last = scene.keyframes.length - 1;
    run.at(path.knots[last]);
    expect(run.playback.skip()).toBe(false);
    expect(run.seeks[run.seeks.length - 1]).toBe(path.duration);
    expect(run.finished()).toBe(1);
    expect(run.phases[run.phases.length - 1]).toBe("ended");
    run.playback.pause();
    expect(run.holds).toEqual([]);
    run.advance();
    expect(run.finished()).toBe(1);
  });

  it("stops without finishing, and a grab ends the tour without restoring twice", () => {
    const run = harness(story);
    run.playback.stop();
    expect(run.restored()).toBe(1);
    run.at(path.knots[1]);
    expect(run.beats).toEqual([0]);
    expect(run.finished()).toBe(0);
    run.playback.stop();
    expect(run.restored()).toBe(1);

    const again = harness(story);
    again.playback.interrupt();
    expect(again.playback.ended).toBe(true);
    expect(again.restored()).toBe(0);
    expect(again.finished()).toBe(0);
    expect(again.phases[again.phases.length - 1]).toBe("ended");
  });
});

describe("playScene without a spline", () => {
  const story = STORIES[0];
  const scene = sceneForStory(story.id);
  if (!scene) throw new Error("missing scene");

  it("flies each shot with that shot's easing, tilt, and caption", () => {
    const run = harness(story, false, false);
    expect(run.paths).toHaveLength(0);
    expect(run.flights).toHaveLength(1);
    expect(run.flights[0].easing).toBe(scene.keyframes[0].caption.easing);
    expect(run.flights[0].duration).toBe(scene.keyframes[0].caption.duration);
    expect(run.flights[0].tilt).toBe(scene.keyframes[0].tilt);
    expect(run.captions[0]).toBe(scene.keyframes[0].caption.text);

    run.advance();
    expect(run.flights).toHaveLength(2);
    expect(run.flights[1].lat).toBe(scene.keyframes[1].camera.lat);
    expect(run.flights[1].easing).toBe(scene.keyframes[1].caption.easing);
  });

  it("stops between shots and does not start the next flight", () => {
    const run = harness(story, false, false);
    run.playback.stop();
    expect(run.restored()).toBe(1);
    run.advance();
    expect(run.flights).toHaveLength(1);
    expect(run.finished()).toBe(0);
  });

  it("reduced motion lands once on the story place, straight down", () => {
    const run = harness(story, true);
    expect(run.paths).toHaveLength(0);
    expect(run.flights).toHaveLength(1);
    expect(run.flights[0].lat).toBe(story.camera.lat);
    expect(run.flights[0].lon).toBe(story.camera.lon);
    expect(run.flights[0].alt).toBe(story.camera.alt);
    expect(run.flights[0].tilt).toBe(0);
    expect(run.flights[0].heading).toBe(0);
    expect(run.captions).toEqual([scene.keyframes[0].caption.text]);
    expect(run.beats).toEqual([0]);
  });

  it("falls back to one still flight when a story has no scene", () => {
    const orphan: Story = {
      id: "not-a-scene",
      title: "Missing",
      blurb: "This story has no scene, so the player uses one still flight.",
      layer: "ndvi",
      from: { year: 2024, month: 4 },
      to: { year: 2024, month: 6 },
      camera: { lat: 1, lon: 2, alt: 1.4 },
    };
    const run = harness(orphan);
    expect(run.flights).toHaveLength(1);
    expect(run.flights[0].lat).toBe(1);
    expect(run.flights[0].tilt).toBe(0);
    expect(run.captions).toEqual([orphan.blurb]);
  });
});
