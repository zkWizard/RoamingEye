import { describe, expect, it } from "vitest";
import {
  IDLE_SPIN_RAD_PER_SEC,
  IDLE_SPIN_WAIT_MS,
  bootHoldsIdleSpin,
  hashHoldsIdleSpin,
  idleSpinRadians,
  turnCamera,
} from "./idleSpin";
import { exploreRowWanted, lookHintWanted } from "./store";

describe("idle spin", () => {
  const ready = {
    dtSec: 0.1,
    idleForMs: IDLE_SPIN_WAIT_MS,
    reduceMotion: false,
    busy: false,
  };

  it("waits, then drifts, and stops when the camera is taken", () => {
    expect(
      idleSpinRadians({ ...ready, idleForMs: IDLE_SPIN_WAIT_MS - 1 })
    ).toBe(0);
    expect(idleSpinRadians(ready)).toBeCloseTo(IDLE_SPIN_RAD_PER_SEC * 0.1, 5);
    expect(idleSpinRadians({ ...ready, busy: true })).toBe(0);
    expect(idleSpinRadians({ ...ready, reduceMotion: true })).toBe(0);
    expect(idleSpinRadians({ ...ready, dtSec: 0 })).toBe(0);
  });

  it("holds a coordinate link still until the visitor takes the camera", () => {
    expect(
      hashHoldsIdleSpin("#layer=water&lat=36.10&lon=-114.40&alt=0.35")
    ).toBe(true);
    expect(hashHoldsIdleSpin("#lat=36.10&lon=-114.40")).toBe(true);
    expect(hashHoldsIdleSpin("#layer=water")).toBe(false);
    expect(hashHoldsIdleSpin("")).toBe(false);
    expect(hashHoldsIdleSpin("#lat=nope&lon=-114.40")).toBe(false);
    expect(hashHoldsIdleSpin("#layer=swe")).toBe(true);
    expect(hashHoldsIdleSpin("#layer=swe&t=2025-08")).toBe(true);
    expect(bootHoldsIdleSpin("", true)).toBe(true);
    expect(bootHoldsIdleSpin("", false)).toBe(false);
  });

  it("lets a plain visit turn once the idle wait has passed", () => {
    expect(hashHoldsIdleSpin("")).toBe(false);
    expect(bootHoldsIdleSpin("#layer=ndvi", false)).toBe(false);
    expect(
      idleSpinRadians({
        dtSec: 0.1,
        idleForMs: IDLE_SPIN_WAIT_MS,
        reduceMotion: false,
        busy: false,
      })
    ).toBeGreaterThan(0);
  });

  it("does not jump after a stalled frame", () => {
    expect(idleSpinRadians({ ...ready, dtSec: 2 })).toBeCloseTo(
      IDLE_SPIN_RAD_PER_SEC * 0.25,
      5
    );
  });

  it("yaws the camera around the poles", () => {
    let x = 1;
    let y = 0;
    let z = 0;
    let looked = false;
    let updated = false;
    turnCamera(
      {
        position: {
          get x() {
            return x;
          },
          get y() {
            return y;
          },
          get z() {
            return z;
          },
          set(nx, ny, nz) {
            x = nx;
            y = ny;
            z = nz;
          },
        },
        lookAt() {
          looked = true;
        },
      },
      {
        target: { x: 0, y: 0, z: 0 },
        update() {
          updated = true;
        },
      },
      0.2
    );
    expect(y).toBe(0);
    expect(z).toBeLessThan(0);
    expect(looked).toBe(true);
    expect(updated).toBe(true);
    turnCamera(
      {
        position: {
          x: 0,
          y: 0,
          z: 0,
          set() {
            throw new Error("a zero turn should not move the camera");
          },
        },
        lookAt() {
          throw new Error("a zero turn should not look");
        },
      },
      { target: { x: 0, y: 0, z: 0 }, update() {} },
      0
    );
  });
});

describe("explore storage", () => {
  it("shows the row and the hint until they are retired", () => {
    expect(exploreRowWanted(null)).toBe(true);
    expect(exploreRowWanted("done")).toBe(false);
    expect(lookHintWanted(null)).toBe(true);
    expect(lookHintWanted("done")).toBe(false);
  });
});
