/**
 * Cinema mode state. Enter hides the usual controls, then the playlist
 * walks forward on a timer until pause, a skip, or exit.
 */

/** How long each view stays on screen before the next glide. */
export const CINEMA_HOLD_MS = 12_000;

export interface CinemaSnapshot {
  active: boolean;
  paused: boolean;
  index: number;
  chromeHidden: boolean;
}

export class CinemaSession {
  private active = false;
  private paused = false;
  private index = 0;
  private heldMs = 0;

  constructor(private readonly count: number) {
    if (!Number.isInteger(count) || count < 1) {
      throw new Error("Cinema mode needs at least one view.");
    }
  }

  snapshot(): CinemaSnapshot {
    return {
      active: this.active,
      paused: this.paused,
      index: this.index,
      chromeHidden: this.active,
    };
  }

  enter(): CinemaSnapshot {
    this.active = true;
    this.paused = false;
    this.index = 0;
    this.heldMs = 0;
    return this.snapshot();
  }

  exit(): CinemaSnapshot {
    this.active = false;
    this.paused = false;
    this.heldMs = 0;
    return this.snapshot();
  }

  /** Escape leaves Cinema mode. Returns true when the key was used. */
  escape(): boolean {
    if (!this.active) return false;
    this.exit();
    return true;
  }

  next(): CinemaSnapshot {
    if (!this.active) return this.snapshot();
    this.index = (this.index + 1) % this.count;
    this.heldMs = 0;
    return this.snapshot();
  }

  prev(): CinemaSnapshot {
    if (!this.active) return this.snapshot();
    this.index = (this.index - 1 + this.count) % this.count;
    this.heldMs = 0;
    return this.snapshot();
  }

  pause(): CinemaSnapshot {
    if (this.active) this.paused = true;
    return this.snapshot();
  }

  resume(): CinemaSnapshot {
    if (this.active) this.paused = false;
    return this.snapshot();
  }

  togglePause(): CinemaSnapshot {
    if (!this.active) return this.snapshot();
    this.paused = !this.paused;
    return this.snapshot();
  }

  /**
   * Advance the hold clock. Returns true when the playlist moved on.
   * Pause, exit, and a skip all leave the clock at zero until play resumes.
   */
  tick(dtMs: number): boolean {
    if (!this.active || this.paused) return false;
    if (!(dtMs > 0) || !Number.isFinite(dtMs)) return false;
    this.heldMs += dtMs;
    if (this.heldMs < CINEMA_HOLD_MS) return false;
    this.next();
    return true;
  }
}
