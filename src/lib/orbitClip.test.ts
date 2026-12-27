import { describe, expect, it } from "vitest";
import {
  createOrbitClip,
  orbitClipFailed,
  orbitClipStarted,
} from "./orbitClip";

function clock() {
  let now = 0;
  let next = 1;
  const timers = new Map<number, { at: number; fn: () => void }>();
  return {
    now: () => now,
    schedule: (fn: () => void, ms: number) => {
      const id = next++;
      timers.set(id, { at: now + ms, fn });
      return id;
    },
    cancel: (id: number) => {
      timers.delete(id);
    },
    advance(ms: number) {
      now += ms;
      for (const [id, timer] of [...timers]) {
        if (timer.at <= now) {
          timers.delete(id);
          timer.fn();
        }
      }
    },
  };
}

describe("orbit clip", () => {
  it("starts only when circling actually begins", () => {
    expect(orbitClipStarted(true, false)).toBe(true);
    expect(orbitClipStarted(true, true)).toBe(false);
    expect(orbitClipFailed(false, false)).toBe(true);
    expect(orbitClipFailed(true, false)).toBe(false);
  });

  it("does not start a still clip when orbit fails", () => {
    const time = clock();
    const run = createOrbitClip(time, 10_000);
    let stopped = 0;
    expect(
      run.begin(
        () => false,
        () => {
          stopped += 1;
        }
      )
    ).toBe(false);
    expect(run.playing()).toBe(false);
    expect(stopped).toBe(0);
  });

  it("ends the wait when the circle cannot start", async () => {
    const time = clock();
    const run = createOrbitClip(time, 10_000);
    const ended = run.ended();
    run.fail();
    await ended;
    expect(run.playing()).toBe(false);
    expect(run.failed()).toBe(true);
    run.arm();
    expect(run.failed()).toBe(false);
  });

  it("ends the circle after the clip length", async () => {
    const time = clock();
    const run = createOrbitClip(time, 10_000);
    let stopped = 0;
    const ended = run.ended();
    expect(
      run.begin(
        () => true,
        () => {
          stopped += 1;
        }
      )
    ).toBe(true);
    expect(run.playing()).toBe(true);
    time.advance(5_000);
    expect(run.progress()).toBeCloseTo(0.5);
    time.advance(5_000);
    await ended;
    expect(run.playing()).toBe(false);
    expect(stopped).toBe(1);
  });
});
