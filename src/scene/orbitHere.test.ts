import { describe, expect, it } from "vitest";
import { PITCH_3D_DEG } from "../lib/cameraPose";
import { orbitKeyframes, startOrbit, type OrbitDriver } from "./orbitHere";

function stub(): {
  driver: OrbitDriver;
  calls: string[];
  done?: () => void;
} {
  const calls: string[] = [];
  const driver: OrbitDriver = {
    armGaze() {
      calls.push("arm");
    },
    flyTo(_lat, _lon, _alt, _duration, _gaze, onDone) {
      calls.push("fly");
      if (onDone) calls.push("has-done");
    },
    flyPath(_frames, _duration, options) {
      calls.push(options?.loop ? "path-loop" : "path");
      calls.push(`ease:${options?.easeIn ?? 0}`);
    },
  };
  return { driver, calls };
}

describe("orbitKeyframes", () => {
  it("holds the place and tilt and walks heading all the way around", () => {
    const frames = orbitKeyframes({
      lat: 27.99,
      lon: 86.93,
      alt: 1.32,
      pitch: 55,
      heading: 20,
    });
    expect(frames).toHaveLength(8);
    expect(frames[0]).toMatchObject({
      lat: 27.99,
      lon: 86.93,
      alt: 1.32,
      pitch: 55,
      heading: 20,
    });
    expect(frames[2].heading - frames[0].heading).toBeCloseTo(90);
    expect(frames[7].heading - frames[0].heading).toBeCloseTo(315);
    for (const frame of frames) {
      expect(frame.lat).toBeCloseTo(27.99);
      expect(frame.pitch).toBeCloseTo(55);
    }
  });
});

describe("startOrbit", () => {
  it("circles immediately when the view is already tilted", () => {
    const { driver, calls } = stub();
    const notes: string[] = [];
    startOrbit({
      flyer: driver,
      pose: () => ({ lat: 28, lon: 86, alt: 1.3, pitch: 55, heading: 10 }),
      announce: (message) => notes.push(message),
    });
    expect(calls).toEqual(["path-loop", `ease:1.8`]);
    expect(notes[0]).toMatch(/Drag, scroll, or tap/);
  });

  it("eases up to the 3D tilt before circling a straight-down view", () => {
    const { driver, calls } = stub();
    let played = false;
    const driverWithDone: OrbitDriver = {
      ...driver,
      flyTo(_lat, _lon, _alt, _duration, gaze, onDone) {
        calls.push("fly");
        expect(gaze?.pitch).toBe(PITCH_3D_DEG);
        onDone?.();
        played = true;
      },
    };
    startOrbit({
      flyer: driverWithDone,
      pose: () => ({ lat: 28, lon: 86, alt: 1.3, pitch: 0, heading: 10 }),
      announce: () => undefined,
    });
    expect(played).toBe(true);
    expect(calls[0]).toBe("arm");
    expect(calls).toContain("path-loop");
  });
});
