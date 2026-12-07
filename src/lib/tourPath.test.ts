import { describe, expect, it } from "vitest";
import { sceneForStory } from "./scenes";
import { STORIES } from "./stories";
import { buildTourPath, shotAt } from "./tourPath";

describe("buildTourPath", () => {
  it("arrives on each shot in order and holds the last one", () => {
    const scene = sceneForStory(STORIES[0].id);
    if (!scene) throw new Error("missing scene");
    const path = buildTourPath(scene.keyframes);
    expect(path.frames).toHaveLength(scene.keyframes.length);
    expect(path.knots[0]).toBe(0);
    let clock = 0;
    scene.keyframes.forEach((frame, index) => {
      expect(path.knots[index]).toBeCloseTo(clock, 5);
      expect(path.frames[index]).toEqual({
        lat: frame.camera.lat,
        lon: frame.camera.lon,
        alt: frame.camera.alt,
        pitch: frame.tilt,
        heading: frame.heading,
      });
      clock += frame.caption.duration;
    });
    expect(path.duration).toBeCloseTo(clock, 5);
    expect(path.duration).toBeGreaterThan(path.knots[path.knots.length - 1]);
  });

  it("is empty for a story with no shots", () => {
    expect(buildTourPath([])).toEqual({ frames: [], knots: [], duration: 0 });
  });
});

describe("shotAt", () => {
  const knots = [0, 4, 9, 14];

  it("keeps a shot up until the camera arrives on the next one", () => {
    expect(shotAt(knots, 0)).toBe(0);
    expect(shotAt(knots, 3.9)).toBe(0);
    expect(shotAt(knots, 4)).toBe(1);
    expect(shotAt(knots, 9)).toBe(2);
    expect(shotAt(knots, 20)).toBe(3);
  });

  it("treats a bad time as the opening shot", () => {
    expect(shotAt(knots, Number.NaN)).toBe(0);
    expect(shotAt([], 3)).toBe(0);
  });
});
