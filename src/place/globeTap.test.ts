import { describe, expect, it } from "vitest";
import {
  createGlobeTapTracker,
  isCleanGlobeTap,
  pointerTravelPx,
} from "./globeTap";

describe("click versus drag", () => {
  it("treats a still pointer as a tap", () => {
    expect(isCleanGlobeTap({ downX: 40, downY: 80, upX: 42, upY: 81 })).toBe(
      true
    );
    expect(pointerTravelPx(40, 80, 42, 81)).toBeLessThan(8);
  });

  it("treats a rotate as a drag", () => {
    expect(isCleanGlobeTap({ downX: 40, downY: 80, upX: 70, upY: 96 })).toBe(
      false
    );
  });

  it("ignores a second finger, a right click, and a cancelled press", () => {
    expect(
      isCleanGlobeTap({
        downX: 10,
        downY: 10,
        upX: 10,
        upY: 10,
        pointerCount: 2,
      })
    ).toBe(false);
    expect(
      isCleanGlobeTap({
        downX: 10,
        downY: 10,
        upX: 10,
        upY: 10,
        button: 2,
      })
    ).toBe(false);
    const tap = createGlobeTapTracker();
    tap.down(12, 18);
    tap.move(40, 50);
    expect(tap.up(40, 50)).toBe(false);
    tap.down(12, 18);
    tap.cancel();
    expect(tap.up(12, 18)).toBe(false);
  });

  it("keeps a small wobble as a tap and a longer slide as a drag", () => {
    const tap = createGlobeTapTracker();
    tap.down(100, 100);
    tap.move(103, 102);
    expect(tap.up(104, 101)).toBe(true);
    tap.down(100, 100);
    tap.move(100, 120);
    expect(tap.up(100, 120)).toBe(false);
  });
});
