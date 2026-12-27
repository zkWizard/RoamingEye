/**
 * One short circle for a Save video clip. The timer and the end signal live
 * here so the entry chunk does not carry them.
 */

export interface OrbitClipClock {
  now(): number;
  schedule(fn: () => void, ms: number): number;
  cancel(id: number): void;
}

export interface OrbitClipRun {
  playing(): boolean;
  progress(): number;
  ended(): Promise<void>;
  /** Start the circle. False leaves the clip idle so the save can fail. */
  begin(start: () => boolean, stop: () => void): boolean;
  finish(stop: () => void): void;
}

export function createOrbitClip(
  clock: OrbitClipClock,
  durationMs: number
): OrbitClipRun {
  let on = false;
  let started = 0;
  let timer = 0;
  const waiters: Array<() => void> = [];

  const finish = (stop: () => void): void => {
    clock.cancel(timer);
    timer = 0;
    if (!on) {
      for (const done of waiters.splice(0)) done();
      return;
    }
    on = false;
    stop();
    for (const done of waiters.splice(0)) done();
  };

  return {
    playing: () => on,
    progress: () => {
      if (!on || durationMs <= 0) return on ? 1 : 0;
      const t = (clock.now() - started) / durationMs;
      if (t < 0) return 0;
      if (t > 1) return 1;
      return t;
    },
    ended: () =>
      new Promise((resolve) => {
        waiters.push(resolve);
      }),
    begin: (start, stop) => {
      if (on) finish(stop);
      if (!start()) return false;
      on = true;
      started = clock.now();
      timer = clock.schedule(() => finish(stop), durationMs);
      return true;
    },
    finish,
  };
}

/** True once the orbit chunk has finished loading and circling is on. */
export function orbitClipStarted(armed: boolean, pending: boolean): boolean {
  return armed && !pending;
}

/** True when the orbit request has settled and circling never started. */
export function orbitClipFailed(armed: boolean, pending: boolean): boolean {
  return !armed && !pending;
}
