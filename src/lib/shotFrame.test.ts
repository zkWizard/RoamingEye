import { describe, expect, it } from "vitest";
import { PerspectiveCamera, Vector3 } from "three";
import { ellipsoidRadiusUnits } from "./cameraZoom";
import { SCENES } from "./scenes";
import {
  frameShift,
  freeRectFromOcclusion,
  projectGround,
  projectShot,
  projectionPan,
  type NdcRect,
} from "./shotFrame";

// Measured while a tour is playing, with the layer list, the search field,
// and the view toolbar tucked away. Desktop 1440x900: wordmark, story card,
// and the timeline. The right edge is clear. Phone 390x844: wordmark, and
// the story strip plus the timeline as one bottom cover. The compass stack
// is not a column.
const VIEWS = [
  {
    name: "desktop 1440x900",
    width: 1440,
    height: 900,
    occlude: { top: 0.112, right: 0, bottom: 0.203, left: 0.258 },
  },
  {
    name: "phone 390x844",
    width: 390,
    height: 844,
    occlude: { top: 0.049, right: 0, bottom: 0.403, left: 0 },
  },
] as const;

function inside(point: { x: number; y: number }, free: NdcRect): boolean {
  return (
    point.x > free.minX &&
    point.x < free.maxX &&
    point.y > free.minY &&
    point.y < free.maxY
  );
}

describe("tour cinema safe area", () => {
  it("opens the right edge the layer list used to cover", () => {
    const cinema = freeRectFromOcclusion(VIEWS[0].occlude, 0.04);
    const crowded = freeRectFromOcclusion(
      {
        top: VIEWS[0].occlude.top,
        right: 0.242,
        bottom: VIEWS[0].occlude.bottom,
        left: VIEWS[0].occlude.left,
      },
      0.04
    );
    expect(VIEWS[0].occlude.right).toBe(0);
    expect(VIEWS[1].occlude.right).toBe(0);
    expect(cinema.maxX).toBeGreaterThan(crowded.maxX + 0.3);
  });
});

describe("frameShift", () => {
  it("puts the subject on the centre of the open rectangle", () => {
    const free: NdcRect = { minX: -0.5, maxX: 0.4, minY: -0.4, maxY: 0.7 };
    const subject = { x: 0.04, y: 0.02 };
    const shift = frameShift(subject, free);
    expect(subject.x + shift.x).toBeCloseTo((free.minX + free.maxX) / 2, 5);
    expect(subject.y + shift.y).toBeCloseTo((free.minY + free.maxY) / 2, 5);
  });

  it("still centres a subject when the globe is taller than the gap", () => {
    const free = freeRectFromOcclusion(VIEWS[0].occlude, 0.04);
    const subject = { x: 0, y: 0 };
    const shift = frameShift(subject, free);
    const moved = { x: subject.x + shift.x, y: subject.y + shift.y };
    expect(inside(moved, free)).toBe(true);
    expect(moved.y).toBeCloseTo((free.minY + free.maxY) / 2, 5);
  });
});

describe("tour stop framing", () => {
  for (const scene of SCENES) {
    for (const [index, frame] of scene.keyframes.entries()) {
      // The tour flies at geocentric distance 1 + altitude, the same
      // number main.ts hands the camera (EARTH_RADIUS is 1).
      const pose = {
        lat: frame.camera.lat,
        lon: frame.camera.lon,
        distance: 1 + frame.camera.alt,
        pitch: frame.tilt,
        heading: frame.heading,
      };
      const surface = ellipsoidRadiusUnits(frame.camera.lat);

      for (const view of VIEWS) {
        it(`${scene.id} stop ${index + 1} centres the place on ${view.name}`, () => {
          const aspect = view.width / view.height;
          const free = freeRectFromOcclusion(view.occlude, 0.04);
          const shot = projectShot(pose, surface, 45, aspect);
          const shift = frameShift(shot.subject, free);
          const placed = {
            x: shot.subject.x + shift.x,
            y: shot.subject.y + shift.y,
          };
          expect(inside(placed, free)).toBe(true);
          expect(placed.x).toBeCloseTo((free.minX + free.maxX) / 2, 2);
          expect(placed.y).toBeCloseTo((free.minY + free.maxY) / 2, 2);

          const northLat = Math.min(89, frame.camera.lat + 2);
          const north = projectGround(
            pose,
            northLat,
            frame.camera.lon,
            surface,
            45,
            aspect
          );
          const dx = north.x - shot.subject.x;
          const dy = north.y - shot.subject.y;
          expect(dy).toBeGreaterThan(0);
          expect(Math.abs(Math.atan2(dx, dy))).toBeLessThan(
            (15 * Math.PI) / 180
          );
        });
      }
    }
  }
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
