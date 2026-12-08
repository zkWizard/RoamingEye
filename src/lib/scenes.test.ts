import { describe, expect, it } from "vitest";
import { isLookId } from "../fx/looks";
import { PITCH_MAX_DEG } from "./cameraPose";
import {
  sceneForStory,
  SCENES,
  SCENE_EASINGS,
  TOUR_ALT_MIN,
  TOUR_TILT_MAX,
  type SceneEasing,
} from "./scenes";
import { STORIES } from "./stories";
import { compareYm } from "./timeline";

const EASINGS = new Set<string>(SCENE_EASINGS);

describe("SCENES", () => {
  it("plays every curated story, and nothing else", () => {
    expect(SCENES.map((scene) => scene.id)).toEqual(
      STORIES.map((story) => story.id)
    );
  });

  for (const story of STORIES) {
    describe(story.id, () => {
      const scene = sceneForStory(story.id);

      it("has several shots and settles on the story's place", () => {
        expect(scene).toBeDefined();
        const frames = scene?.keyframes ?? [];
        expect(frames.length).toBeGreaterThanOrEqual(3);
        expect(
          frames.some(
            (frame) =>
              frame.camera.lat === story.camera.lat &&
              frame.camera.lon === story.camera.lon &&
              frame.camera.alt === story.camera.alt
          )
        ).toBe(true);
      });

      it("keeps the story's layer and only its overlays", () => {
        const allowed = new Set(story.overlays ?? []);
        for (const frame of scene?.keyframes ?? []) {
          expect(frame.layers.base).toBe(story.layer);
          for (const id of frame.layers.overlays ?? []) {
            expect(allowed.has(id), id).toBe(true);
          }
        }
      });

      it("walks the story's months from the first to the last", () => {
        const frames = scene?.keyframes ?? [];
        expect(frames[0]?.time).toEqual(story.from);
        expect(frames[frames.length - 1]?.time).toEqual(story.to);
        for (let i = 1; i < frames.length; i++) {
          expect(
            compareYm(frames[i - 1].time, frames[i].time)
          ).toBeLessThanOrEqual(0);
        }
      });

      it("is a flyable shot with a plain caption", () => {
        for (const frame of scene?.keyframes ?? []) {
          expect(Math.abs(frame.camera.lat)).toBeLessThanOrEqual(90);
          expect(Math.abs(frame.camera.lon)).toBeLessThanOrEqual(180);
          expect(frame.camera.alt).toBeGreaterThan(0);
          expect(frame.camera.alt).toBeLessThanOrEqual(20);
          expect(frame.tilt).toBeGreaterThanOrEqual(0);
          expect(frame.tilt).toBeLessThanOrEqual(PITCH_MAX_DEG);
          // A steeper or closer stop puts the place on the horizon.
          expect(frame.tilt).toBeLessThanOrEqual(TOUR_TILT_MAX);
          expect(frame.camera.alt).toBeGreaterThanOrEqual(TOUR_ALT_MIN);
          // A turned heading rolls the globe. North stays up on every stop.
          expect(frame.heading).toBe(0);
          expect(isLookId(frame.look)).toBe(true);
          expect(EASINGS.has(frame.caption.easing)).toBe(true);
          expect(frame.caption.duration).toBeGreaterThanOrEqual(2);
          expect(frame.caption.duration).toBeLessThanOrEqual(12);
          expect(frame.caption.text.length).toBeGreaterThan(24);
          expect(frame.caption.text.length).toBeLessThanOrEqual(110);
          expect(frame.caption.text).not.toContain("\u2014");
        }
      });
    });
  }
});

describe("sceneForStory", () => {
  it("finds a scene and rejects anything else", () => {
    expect(sceneForStory(STORIES[0].id)?.id).toBe(STORIES[0].id);
    expect(sceneForStory("nope")).toBeUndefined();
    expect(sceneForStory("toString")).toBeUndefined();
    expect(sceneForStory("__proto__")).toBeUndefined();
  });

  it("names only the easings a flight can play", () => {
    const sample: SceneEasing = "ease-in-out";
    expect(SCENE_EASINGS).toContain(sample);
  });
});
