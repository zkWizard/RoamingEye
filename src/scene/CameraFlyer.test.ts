import { describe, it, expect } from "vitest";
import { PerspectiveCamera } from "three";
import type { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CameraFlyer, type CameraKeyframe } from "./CameraFlyer";
import { latLngToVector3, vector3ToLatLng } from "../lib/geo";

const stubControls = (): OrbitControls =>
  ({ enabled: true, update: () => true }) as unknown as OrbitControls;

describe("CameraFlyer reduced-motion (instant) mode", () => {
  it("lands at the destination in a single step, no flight", () => {
    const camera = new PerspectiveCamera();
    camera.position.set(0, 0, 3.2);
    const flyer = new CameraFlyer(camera, stubControls(), true);

    flyer.flyTo(48.86, 2.35, 1.8); // Paris at distance 1.8
    expect(flyer.isFlying).toBe(false);

    const expected = latLngToVector3(48.86, 2.35, 1)
      .normalize()
      .multiplyScalar(1.8);
    expect(camera.position.distanceTo(expected)).toBeLessThan(1e-9);
  });

  it("animated mode still tweens (isFlying until duration elapses)", () => {
    const camera = new PerspectiveCamera();
    camera.position.set(0, 0, 3.2);
    const flyer = new CameraFlyer(camera, stubControls(), false);
    flyer.flyTo(48.86, 2.35, 1.8, 1.0);
    expect(flyer.isFlying).toBe(true);
    flyer.update(0.5);
    expect(flyer.isFlying).toBe(true);
    flyer.update(0.6);
    expect(flyer.isFlying).toBe(false);
  });
});

describe("CameraFlyer easing", () => {
  function pitchAt(easing: "linear" | "ease-in" | "ease-out" | "ease-in-out") {
    const flyer = new CameraFlyer(
      new PerspectiveCamera(),
      stubControls(),
      false
    );
    flyer.armGaze(0, 0);
    flyer.flyTo(10, 20, 2, 1, { pitch: 40, heading: 0 }, undefined, easing);
    flyer.update(0.25);
    return flyer.takeGaze()?.pitch ?? -1;
  }

  it("spends the start of an ease-in almost still, and an ease-out already moving", () => {
    const linear = pitchAt("linear");
    const easeIn = pitchAt("ease-in");
    const easeOut = pitchAt("ease-out");
    expect(linear).toBeCloseTo(10, 5);
    expect(easeIn).toBeLessThan(2);
    expect(easeOut).toBeGreaterThan(20);
  });
});

describe("CameraFlyer gaze", () => {
  it("blends pitch and heading and lands on the nadir orbit", () => {
    const camera = new PerspectiveCamera();
    camera.position.set(0, 0, 3.2);
    const flyer = new CameraFlyer(camera, stubControls(), false);
    flyer.armGaze(0, 170);
    flyer.flyTo(48.86, 2.35, 1.8, 1, { pitch: 55, heading: -170 });

    flyer.update(0.5);
    const mid = flyer.takeGaze();
    // 170 -> -170 takes the short way across ±180, not the long way through 0.
    expect(Math.abs(Math.abs(mid?.heading ?? 0) - 180)).toBeLessThan(1);
    expect(mid?.pitch).toBeCloseTo(27.5, 0);

    flyer.update(0.6);
    expect(flyer.isFlying).toBe(false);
    const expected = latLngToVector3(48.86, 2.35, 1)
      .normalize()
      .multiplyScalar(1.8);
    expect(camera.position.distanceTo(expected)).toBeLessThan(1e-6);
    const landed = flyer.takeGaze();
    expect(landed?.pitch).toBeCloseTo(55);
    expect(landed?.heading).toBeCloseTo(-170);
  });
});

describe("CameraFlyer.cancel", () => {
  it("stops mid-flight where the camera is and hands the controls back", () => {
    const camera = new PerspectiveCamera();
    camera.position.set(0, 0, 3.2);
    const controls = stubControls();
    const flyer = new CameraFlyer(camera, controls, false);
    flyer.flyTo(48.86, 2.35, 1.8, 1.0);
    expect(controls.enabled).toBe(false);

    flyer.update(0.4);
    const midFlight = camera.position.clone();
    flyer.cancel();

    expect(flyer.isFlying).toBe(false);
    expect(controls.enabled).toBe(true);
    flyer.update(0.4); // later frames no longer move it
    expect(camera.position.equals(midFlight)).toBe(true);
  });

  it("is a no-op when nothing is flying", () => {
    const camera = new PerspectiveCamera();
    const controls = stubControls();
    controls.enabled = false; // e.g. the region drawer holds them
    new CameraFlyer(camera, controls, false).cancel();
    expect(controls.enabled).toBe(false);
  });
});

function circle(headingStep: number): CameraKeyframe[] {
  const frames: CameraKeyframe[] = [];
  for (let heading = 0; heading < 360; heading += headingStep) {
    frames.push({ lat: 28, lon: 86, alt: 1.4, pitch: 55, heading });
  }
  return frames;
}

describe("CameraFlyer path", () => {
  it("splines heading at a steady pace and holds the other channels", () => {
    const camera = new PerspectiveCamera();
    const flyer = new CameraFlyer(camera, stubControls(), false);
    flyer.flyPath(circle(90), 4, { loop: true });
    flyer.update(0);
    expect(flyer.takeGaze()?.heading).toBeCloseTo(0, 4);
    flyer.update(0.5);
    expect(flyer.takeGaze()?.heading).toBeCloseTo(45, 4);
    flyer.update(0.5);
    expect(flyer.takeGaze()?.heading).toBeCloseTo(90, 4);
    expect(flyer.isOnPath).toBe(true);
    const there = vector3ToLatLng(camera.position);
    expect(there.lat).toBeCloseTo(28, 4);
    expect(there.lon).toBeCloseTo(86, 4);
    expect(camera.position.length()).toBeCloseTo(1.4, 4);
    expect(flyer.takeGaze()).toBeNull();
    flyer.update(0);
    expect(flyer.takeGaze()?.pitch).toBeCloseTo(55, 4);
  });

  it("eases out of a standstill, then cruises", () => {
    const flyer = new CameraFlyer(
      new PerspectiveCamera(),
      stubControls(),
      false
    );
    flyer.flyPath(circle(90), 4, { loop: true, easeIn: 1 });
    flyer.update(0.05);
    expect(Math.abs(flyer.takeGaze()?.heading ?? 90)).toBeLessThan(1);
    flyer.update(0.95);
    // Half a second of path time, not a full second, because the ease spent
    // the first wall second accelerating.
    expect(flyer.takeGaze()?.heading).toBeCloseTo(45, 3);
  });

  it("loops without a heading jump at the seam", () => {
    const flyer = new CameraFlyer(
      new PerspectiveCamera(),
      stubControls(),
      false
    );
    flyer.flyPath(circle(90), 4, { loop: true });
    flyer.update(0);
    let previous = flyer.takeGaze()?.heading ?? 0;
    let biggest = 0;
    for (let i = 0; i < 100; i++) {
      flyer.update(0.05);
      const heading = flyer.takeGaze()?.heading ?? 0;
      let step = heading - previous;
      if (step > 180) step -= 360;
      if (step < -180) step += 360;
      biggest = Math.max(biggest, Math.abs(step));
      previous = heading;
    }
    // 360 degrees over 4 seconds is 4.5 degrees per 0.05 second step.
    expect(biggest).toBeLessThan(8);
    expect(flyer.isFlying).toBe(true);
    expect(flyer.takeDone()).toBeNull();
  });

  it("crosses the date line the short way", () => {
    const camera = new PerspectiveCamera();
    const flyer = new CameraFlyer(camera, stubControls(), false);
    flyer.flyPath(
      [
        { lat: 10, lon: 170, alt: 2, pitch: 0, heading: 0 },
        { lat: 10, lon: 175, alt: 2, pitch: 0, heading: 0 },
        { lat: 10, lon: -175, alt: 2, pitch: 0, heading: 0 },
        { lat: 10, lon: -170, alt: 2, pitch: 0, heading: 0 },
      ],
      3
    );
    flyer.update(1.5);
    const mid = vector3ToLatLng(camera.position);
    expect(Math.abs(Math.abs(mid.lon) - 180)).toBeLessThan(20);
    expect(Math.abs(mid.lon)).toBeGreaterThan(160);
  });

  it("lands on the last sample and reports done once", () => {
    const camera = new PerspectiveCamera();
    const flyer = new CameraFlyer(camera, stubControls(), false);
    let landed = 0;
    flyer.flyPath(
      [
        { lat: 0, lon: 0, alt: 2, pitch: 10, heading: 0 },
        { lat: 20, lon: 30, alt: 1.6, pitch: 40, heading: 80 },
      ],
      1,
      { onDone: () => landed++ }
    );
    flyer.update(1.1);
    expect(flyer.isFlying).toBe(false);
    const gaze = flyer.takeGaze();
    expect(gaze?.pitch).toBeCloseTo(40, 3);
    expect(gaze?.heading).toBeCloseTo(80, 3);
    const there = vector3ToLatLng(camera.position);
    expect(there.lat).toBeCloseTo(20, 3);
    expect(there.lon).toBeCloseTo(30, 3);
    flyer.takeDone()?.();
    expect(landed).toBe(1);
    expect(flyer.takeDone()).toBeNull();
  });

  it("does not fire done when a path is cancelled", () => {
    const flyer = new CameraFlyer(
      new PerspectiveCamera(),
      stubControls(),
      false
    );
    let landed = 0;
    flyer.flyPath(circle(90), 4, { onDone: () => landed++ });
    flyer.update(0.4);
    flyer.cancel();
    flyer.update(5);
    expect(landed).toBe(0);
    expect(flyer.takeDone()).toBeNull();
    expect(flyer.isFlying).toBe(false);
  });

  it("reduced motion lands on the last sample without playing", () => {
    const camera = new PerspectiveCamera();
    const flyer = new CameraFlyer(camera, stubControls(), true);
    flyer.flyPath(circle(45), 32, { loop: true });
    expect(flyer.isFlying).toBe(false);
    expect(flyer.isOnPath).toBe(false);
    const gaze = flyer.takeGaze();
    expect(gaze?.heading).toBeCloseTo(315, 3);
    expect(gaze?.pitch).toBeCloseTo(55, 3);
  });
});
