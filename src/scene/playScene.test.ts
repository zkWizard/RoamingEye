import { describe, expect, it } from "vitest";
import { sceneForStory } from "../lib/scenes";
import { STORIES, type Story } from "../lib/stories";
import {
  playScene,
  type SceneFlight,
  type ScenePlaybackHost,
} from "./playScene";

function harness(story: Story, reduceMotion = false) {
  const flights: SceneFlight[] = [];
  const captions: string[] = [];
  const beats: number[] = [];
  const shots: Array<[number, number]> = [];
  let restored = 0;
  let finished = 0;
  let pending: (() => void) | undefined;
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
  };
  const playback = playScene(story, host);
  return {
    flights,
    captions,
    beats,
    shots,
    restored: () => restored,
    finished: () => finished,
    advance: () => pending?.(),
    playback,
  };
}

describe("playScene", () => {
  const story = STORIES[0];
  const scene = sceneForStory(story.id);
  if (!scene) throw new Error("missing scene");

  it("flies each shot with that shot's easing, tilt, and caption", () => {
    const run = harness(story);
    expect(run.flights).toHaveLength(1);
    expect(run.flights[0].easing).toBe(scene.keyframes[0].caption.easing);
    expect(run.flights[0].duration).toBe(scene.keyframes[0].caption.duration);
    expect(run.flights[0].tilt).toBe(scene.keyframes[0].tilt);
    expect(run.captions[0]).toBe(scene.keyframes[0].caption.text);
    expect(run.beats).toEqual([0]);

    run.advance();
    expect(run.flights).toHaveLength(2);
    expect(run.flights[1].lat).toBe(scene.keyframes[1].camera.lat);
    expect(run.flights[1].easing).toBe(scene.keyframes[1].caption.easing);
    expect(run.captions[1]).toBe(scene.keyframes[1].caption.text);
    expect(run.beats).toEqual([0, 1]);
  });

  it("stops between shots and does not start the next flight", () => {
    const run = harness(story);
    run.playback.stop();
    expect(run.restored()).toBe(1);
    run.advance();
    expect(run.flights).toHaveLength(1);
    run.playback.stop();
    expect(run.restored()).toBe(1);
    expect(run.finished()).toBe(0);
  });

  it("reports each shot and finishes once the last flight lands", () => {
    const run = harness(story);
    const count = scene.keyframes.length;
    expect(run.shots).toEqual([[0, count]]);
    for (let i = 1; i < count; i += 1) {
      run.advance();
      expect(run.finished()).toBe(0);
    }
    expect(run.shots.map(([index]) => index)).toEqual(
      scene.keyframes.map((_, index) => index)
    );
    run.advance();
    expect(run.finished()).toBe(1);
  });

  it("reduced motion lands once on the story place, straight down", () => {
    const run = harness(story, true);
    expect(run.flights).toHaveLength(1);
    expect(run.flights[0].lat).toBe(story.camera.lat);
    expect(run.flights[0].lon).toBe(story.camera.lon);
    expect(run.flights[0].alt).toBe(story.camera.alt);
    expect(run.flights[0].tilt).toBe(0);
    expect(run.flights[0].heading).toBe(0);
    expect(typeof run.flights[0].onDone).toBe("function");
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
