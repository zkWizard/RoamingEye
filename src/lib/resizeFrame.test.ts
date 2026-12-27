import { describe, expect, it, vi } from "vitest";
import { afterResize } from "./resizeFrame";

describe("afterResize", () => {
  it("coalesces observer work onto the next frame", () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      frames.push(cb);
      return frames.length;
    });
    const run = vi.fn();
    const schedule = afterResize(run);
    schedule();
    schedule();
    expect(run).not.toHaveBeenCalled();
    expect(frames).toHaveLength(1);
    frames[0]?.(0);
    expect(run).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});
