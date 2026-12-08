import { describe, expect, it } from "vitest";
import { PerspectiveCamera, Vector3 } from "three";
import {
  frameShift,
  freeRectFromOcclusion,
  projectShot,
  projectionPan,
  type NdcRect,
} from "./shotFrame";

const DESKTOP = { top: 0.1, right: 0.26, bottom: 0.2, left: 0.28 };

function inside(point: { x: number; y: number }, free: NdcRect): boolean {
  return (
    point.x > free.minX &&
    point.x < free.maxX &&
    point.y > free.minY &&
    point.y < free.maxY
  );
}

describe("frameShift", () => {
  it("centers a subject whose globe fits in the open rectangle", () => {
    const free: NdcRect = { minX: -0.5, maxX: 0.4, minY: -0.4, maxY: 0.7 };
    const disc: NdcRect = { minX: -0.15, maxX: 0.2, minY: -0.1, maxY: 0.2 };
    const subject = { x: 0.04, y: 0.02 };
    const shift = frameShift(disc, subject, free);
    const centerY = (free.minY + free.maxY) / 2;
    expect(subject.y + shift.y).toBeCloseTo(centerY, 1);
    expect(disc.minY + shift.y).toBeGreaterThanOrEqual(free.minY - 1e-6);
    expect(disc.maxY + shift.y).toBeLessThanOrEqual(free.maxY + 1e-6);
  });

  it("fills the open rectangle when a tilted globe is taller than it", () => {
    // The Saharan dust hold: the limb runs far off the bottom of the screen
    // and the subject sits on the horizon, at the screen centre.
    const free = freeRectFromOcclusion(DESKTOP, 0.04);
    const disc: NdcRect = { minX: -0.76, maxX: 0.76, minY: -2.39, maxY: 0.24 };
    const subject = { x: 0, y: 0 };
    const shift = frameShift(disc, subject, free);
    const moved = { x: subject.x + shift.x, y: subject.y + shift.y };
    expect(inside(moved, free)).toBe(true);
    expect(disc.maxY + shift.y).toBeGreaterThan(free.maxY - 0.2);
    expect(disc.minY + shift.y).toBeLessThan(free.minY);
    // Empty sky used to fill the top of the window. The planet now reaches it.
    expect(shift.y).toBeGreaterThan(0.3);
  });
});

describe("projectShot", () => {
  it("keeps the dust subject inside the open rectangle after the slide", () => {
    const pose = {
      lat: 18,
      lon: -30,
      distance: 2.6,
      pitch: 52,
      heading: 0,
    };
    const shot = projectShot(pose, 1, 45, 1440 / 900);
    expect(Math.abs(shot.subject.x)).toBeLessThan(0.05);
    expect(Math.abs(shot.subject.y)).toBeLessThan(0.05);
    expect(shot.disc.minY).toBeLessThan(-1.5);
    const free = freeRectFromOcclusion(DESKTOP, 0.04);
    const shift = frameShift(shot.disc, shot.subject, free);
    const moved = {
      x: shot.subject.x + shift.x,
      y: shot.subject.y + shift.y,
    };
    expect(inside(moved, free)).toBe(true);
    expect(shot.disc.maxY + shift.y).toBeGreaterThan(free.maxY - 0.25);
    expect(shift.y).toBeGreaterThan(0.3);
  });

  it("lifts a phone horizon above the story strip", () => {
    const free = freeRectFromOcclusion(
      { top: 0.12, right: 0.02, bottom: 0.48, left: 0.02 },
      0.04
    );
    const disc: NdcRect = {
      minX: -2.6,
      maxX: 2.6,
      minY: -2.39,
      maxY: 0.24,
    };
    const subject = { x: 0, y: 0 };
    const shift = frameShift(disc, subject, free);
    expect(inside({ x: shift.x, y: shift.y }, free)).toBe(true);
    expect(shift.y).toBeGreaterThan(0.2);
  });
});

describe("projectionPan", () => {
  it("moves a projected point by the shift", () => {
    const camera = new PerspectiveCamera(45, 1.6, 0.01, 100);
    camera.position.set(0, 0, 3);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    const point = new Vector3(0.2, 0.1, 0);
    const before = point.clone().project(camera);
    const shift = { x: 0.25, y: -0.4 };
    const pan = projectionPan(shift);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] += pan.x;
    camera.projectionMatrix.elements[9] += pan.y;
    const after = point.clone().project(camera);
    expect(after.x).toBeCloseTo(before.x + shift.x, 4);
    expect(after.y).toBeCloseTo(before.y + shift.y, 4);
  });
});
