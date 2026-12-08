import { describe, expect, it } from "vitest";
import { PerspectiveCamera, Vector3 } from "three";
import { latLngToVector3, vector3ToLatLng } from "./geo";
import {
  PITCH_3D_DEG,
  applyPose,
  clampPitch,
  poseVectors,
  wrapHeading,
} from "./cameraPose";

describe("camera pose", () => {
  const surface = 1;

  it("looks straight down the radial when pitch and heading are zero", () => {
    const { eye, target } = poseVectors(
      { lat: 28, lon: 86, distance: 1.4, pitch: 0, heading: 0 },
      surface
    );
    const radial = latLngToVector3(28, 86, 1.4);
    expect(eye.distanceTo(radial)).toBeLessThan(1e-6);
    expect(target.distanceTo(latLngToVector3(28, 86, surface))).toBeLessThan(
      1e-6
    );
  });

  it("pitches back from the ground point by the requested angle", () => {
    const pose = {
      lat: 46,
      lon: 8,
      distance: 1.35,
      pitch: PITCH_3D_DEG,
      heading: 0,
    };
    const { eye, target } = poseVectors(pose, surface);
    const up = target.clone().normalize();
    const view = target.clone().sub(eye).normalize();
    const fromNadir = Math.acos(
      Math.min(1, Math.max(-1, view.dot(up.clone().negate())))
    );
    expect((fromNadir * 180) / Math.PI).toBeCloseTo(PITCH_3D_DEG, 4);
    expect(eye.length()).toBeGreaterThan(surface);
  });

  it("turns the eye around the point when the heading changes", () => {
    const base = { lat: 36, lon: -112, distance: 1.2, pitch: 50, heading: 0 };
    const north = poseVectors(base, surface).eye;
    const east = poseVectors({ ...base, heading: 90 }, surface).eye;
    expect(north.distanceTo(east)).toBeGreaterThan(0.05);
  });

  it("clamps pitch and wraps heading", () => {
    expect(clampPitch(120)).toBe(80);
    expect(clampPitch(-4)).toBe(0);
    expect(wrapHeading(190)).toBeCloseTo(-170, 5);
    expect(wrapHeading(0)).toBe(0);
  });

  it("keeps the globe centered when a steep view turns sideways", () => {
    const camera = new PerspectiveCamera(45, 1440 / 900, 0.01, 100);
    // The ocean shot of the dust tour: heading due west, pitched toward the limb.
    applyPose(
      camera,
      { lat: 18, lon: -30, distance: 2.6, pitch: 52, heading: -90 },
      surface
    );
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    const origin = new Vector3(0, 0, 0).project(camera);
    // World up rolls this same pose to about x = 0.5, off the side of the frame.
    expect(Math.abs(origin.x)).toBeLessThan(0.08);
    expect(origin.y).toBeLessThan(-0.4);
  });

  it("keeps north above the subject when the view pitches straight back", () => {
    const camera = new PerspectiveCamera(45, 1440 / 900, 0.01, 100);
    applyPose(
      camera,
      { lat: 18, lon: -30, distance: 2.6, pitch: 52, heading: 0 },
      surface
    );
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    const subject = latLngToVector3(18, -30, surface).project(camera);
    const north = latLngToVector3(28, -30, surface).project(camera);
    expect(north.y).toBeGreaterThan(subject.y + 0.02);
    expect(Math.abs(north.x - subject.x)).toBeLessThan(0.08);
  });

  it("keeps a steep eye outside a raised ground distance", () => {
    const pose = {
      lat: 27.99,
      lon: 86.93,
      distance: 1.01,
      pitch: 70,
      heading: 20,
    };
    const { eye } = poseVectors(pose, 0.996);
    const ll = vector3ToLatLng(eye);
    expect(Math.abs(ll.lat)).toBeLessThanOrEqual(90);
    expect(eye.length()).toBeGreaterThan(0.5);
  });
});
