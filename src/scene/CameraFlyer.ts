import { PerspectiveCamera, Vector3 } from "three";
import type { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { latLngToVector3 } from "../lib/geo";

/**
 * Animates the camera to focus a lat/lon on the globe, rotating the point to
 * face the viewer and zooming to the given distance. A flight can also blend
 * pitch and heading, or follow a Catmull-Rom path of lat, lon, alt, pitch,
 * and heading so a tour can reuse the same player. Ticked each frame from the
 * render loop; hands control back to OrbitControls when done. The camera stays
 * on the nadir orbit while it moves. The caller applies the blended gaze after
 * the controls update.
 */

/** Pitch (degrees from nadir) and heading (degrees clockwise from north). */
export interface FlightGaze {
  pitch: number;
  heading: number;
}

/**
 * How a straight flight spends its time. `ease-in-out` is the flight this
 * class has always flown. A scene picks one per shot.
 */
export type FlightEasing = "linear" | "ease-in" | "ease-out" | "ease-in-out";

/**
 * One sample on a camera path.
 * `alt` is the geocentric distance, the same number {@link CameraFlyer.flyTo}
 * takes as `distance` (the share link stores that distance minus 1).
 */
export interface CameraKeyframe {
  lat: number;
  lon: number;
  alt: number;
  pitch: number;
  heading: number;
}

export interface FlyPathOptions {
  /** Repeat until {@link CameraFlyer.cancel}. The loop is closed, so it has no seam. */
  loop?: boolean;
  /**
   * Seconds of acceleration from a standstill at the start of the first pass.
   * Later loops, and any time after this, run at a steady pace.
   * Ignored when `clock` is `ease-in-out`.
   */
  easeIn?: number;
  /**
   * How wall-clock time maps onto the path. `linear` is the orbit. A tour
   * uses `ease-in-out` so the whole flight leaves and arrives gently without
   * stopping on the shots in between.
   */
  clock?: "linear" | "ease-in-out";
  /**
   * Path time, in seconds, at each sample. The first knot is 0. After the
   * last knot the camera holds that sample until `duration`. A loop ignores
   * knots and keeps the even spacing an orbit wants.
   */
  knots?: readonly number[];
  /** Path time after each step, including the opening sample. */
  onProgress?: (seconds: number) => void;
  /** Fires once when a one-pass path lands. A loop never fires it. */
  onDone?: () => void;
}

export class CameraFlyer {
  private active = false;
  private mode: "idle" | "tween" | "path" = "idle";
  private elapsed = 0;
  private duration = 1.4;
  private readonly startPos = new Vector3();
  private readonly endPos = new Vector3();
  private startPitch = 0;
  private startHeading = 0;
  private endPitch = 0;
  private endHeading = 0;
  private flightEasing: FlightEasing = "ease-in-out";
  private pitchNow = 0;
  private headingNow = 0;
  private gazing = false;
  private gazeFresh = false;
  private channels: number[][] = [];
  private pathLoop = false;
  private pathDuration = 1;
  private pathEaseIn = 0;
  private pathElapsed = 0;
  private pathHold = false;
  private pathClock: "linear" | "ease-in-out" = "linear";
  private pathKnots: number[] | null = null;
  private pathProgress: ((seconds: number) => void) | null = null;
  private pathReported = Number.NaN;
  /** Set by {@link cancel}, cleared when a new move starts or the flag is read. */
  private interrupted = false;
  /** Completion callback while a move is still running. */
  private pendingDone: (() => void) | null = null;
  /** Completion callback waiting for the render loop to apply the landing. */
  private readyDone: (() => void) | null = null;

  constructor(
    private readonly camera: PerspectiveCamera,
    private readonly controls: OrbitControls,
    /** prefers-reduced-motion: place the camera instantly, no tween. */
    private readonly instant = false
  ) {}

  /** True while a flight or a path is in progress. */
  get isFlying(): boolean {
    return this.active;
  }

  /** True while a path (not a straight fly-to) owns the camera. */
  get isOnPath(): boolean {
    return this.active && this.mode === "path";
  }

  /**
   * The gaze a flight is leaving. Call this with the view's current pitch and
   * heading before {@link flyTo} so the blend starts there. The camera itself
   * stays on the nadir orbit: OrbitControls reads that pose, and the caller
   * applies the blended gaze afterwards.
   */
  armGaze(pitch: number, heading: number): void {
    this.pitchNow = pitch;
    this.headingNow = heading;
  }

  /**
   * Fly the nadir point to `lat`/`lon`. Pass `gaze` to blend pitch and heading
   * along the same ease. Omit it and the flight is the straight-down one this
   * class has always flown.
   *
   * `startPos` is the camera position at the call. The caller puts the nadir
   * camera back first, or a tilted eye would be read as the orbit.
   *
   * `onDone` runs once, after the landing pose is applied. Cancel drops it.
   */
  flyTo(
    lat: number,
    lon: number,
    distance: number,
    duration?: number,
    gaze?: FlightGaze,
    onDone?: () => void,
    easing?: FlightEasing
  ): void {
    this.stopMoving();
    this.flightEasing = easing ?? "ease-in-out";
    this.pendingDone = onDone ?? null;
    this.startPos.copy(this.camera.position);
    this.endPos
      .copy(latLngToVector3(lat, lon, 1))
      .normalize()
      .multiplyScalar(distance);
    if (gaze) {
      this.gazing = true;
      this.startPitch = this.pitchNow;
      this.startHeading = this.headingNow;
      this.endPitch = gaze.pitch;
      this.endHeading = gaze.heading;
      this.blendGaze(0);
    } else {
      this.gazing = false;
      this.gazeFresh = false;
    }
    if (this.instant) {
      // Reduced motion: land at the destination in a single step.
      this.camera.position.copy(this.endPos);
      this.camera.lookAt(0, 0, 0);
      if (this.gazing) this.blendGaze(1);
      this.finishInstant();
      return;
    }
    const span = this.startPos.distanceTo(this.endPos);
    this.duration = duration ?? flightDurationSeconds(span);
    this.elapsed = 0;
    this.mode = "tween";
    this.active = true;
    this.controls.enabled = false; // drive the camera until it lands or is grabbed
  }

  /**
   * Play `frames` with a uniform Catmull-Rom spline on each channel. Heading
   * and longitude take the short way between samples, including across the
   * date line. `duration` is the seconds from the first sample to the last
   * on an open path, or one revolution when `loop` is set.
   *
   * A closed loop needs at least three samples so the turn has a direction.
   * Fewer samples play once. Reduced motion lands on the last sample.
   */
  flyPath(
    frames: readonly CameraKeyframe[],
    duration = 32,
    options?: FlyPathOptions
  ): void {
    const clean = frames.filter(
      (frame) =>
        Number.isFinite(frame.lat) &&
        Number.isFinite(frame.lon) &&
        Number.isFinite(frame.alt) &&
        Number.isFinite(frame.pitch) &&
        Number.isFinite(frame.heading)
    );
    if (clean.length === 0) return;
    this.stopMoving();
    this.channels = [
      unwrapChannel(clean.map((frame) => frame.lat)),
      unwrapChannel(clean.map((frame) => frame.lon)),
      unwrapChannel(clean.map((frame) => frame.alt)),
      unwrapChannel(clean.map((frame) => frame.pitch)),
      unwrapChannel(clean.map((frame) => frame.heading)),
    ];
    this.pathLoop = options?.loop === true && clean.length >= 3;
    this.pathClock =
      options?.clock === "ease-in-out" ? "ease-in-out" : "linear";
    this.pathEaseIn =
      this.pathClock === "ease-in-out" ? 0 : Math.max(0, options?.easeIn ?? 0);
    const knots = options?.knots;
    this.pathKnots =
      knots && knots.length === clean.length && knots.every(Number.isFinite)
        ? knots.map((knot) => knot)
        : null;
    const asked = Number.isFinite(duration) && duration > 0 ? duration : 0;
    const knotEnd =
      this.pathKnots && this.pathKnots.length > 0
        ? this.pathKnots[this.pathKnots.length - 1]
        : 0;
    this.pathDuration = Math.max(asked, knotEnd);
    this.pathElapsed = 0;
    this.pathHold = false;
    this.pathProgress = options?.onProgress ?? null;
    this.pathReported = Number.NaN;
    this.pendingDone = options?.onDone ?? null;
    const placeLast =
      clean.length === 1 || this.instant || this.pathDuration === 0;
    if (placeLast) {
      const last = clean.length - 1;
      this.writeChannel(last);
      this.finishInstant();
      return;
    }
    this.mode = "path";
    this.active = true;
    this.controls.enabled = false;
    this.placeOnPath(0);
    this.report(0);
  }

  /**
   * Freeze a path where it is. The camera stays on the path, so a later
   * resume carries on. A straight fly-to ignores this.
   */
  holdPath(held: boolean): void {
    if (this.mode !== "path") return;
    this.pathHold = held;
  }

  /**
   * Jump to `seconds` of path time. The progress callback runs for the new
   * time. Landing on the end finishes the path.
   */
  seekPath(seconds: number): void {
    if (!this.active || this.mode !== "path" || !(this.pathDuration > 0)) {
      return;
    }
    const span = this.pathDuration;
    const target = Math.min(span, Math.max(0, seconds));
    this.pathElapsed = this.elapsedFor(target);
    if (target >= span) {
      this.writeChannel(this.channels[0].length - 1);
      this.report(span);
      this.finishAnimated();
      return;
    }
    this.placeOnPath(target);
    this.report(target);
  }

  /**
   * Hand the camera straight back mid-move: a press, wheel or arrow key on
   * the globe. The camera stays exactly where the move had got to (the live
   * position, not the destination), so nothing jumps, and OrbitControls picks
   * up from there. Input is never locked out for the length of a transition.
   * A completion callback does not run.
   */
  cancel(): void {
    if (!this.active) return;
    this.active = false;
    this.mode = "idle";
    this.pendingDone = null;
    this.readyDone = null;
    this.pathProgress = null;
    this.interrupted = true;
    this.controls.enabled = true;
    this.controls.update();
  }

  /**
   * True once, after {@link cancel} stopped a move the user took back.
   * A move that landed on its own does not set this.
   */
  takeInterrupted(): boolean {
    const flag = this.interrupted;
    this.interrupted = false;
    return flag;
  }

  /**
   * A move that finished since the last call. The render loop reads this
   * after it has applied the landing gaze, so the callback sees that pose.
   */
  takeDone(): (() => void) | null {
    const done = this.readyDone;
    this.readyDone = null;
    return done;
  }

  update(delta: number): void {
    if (!this.active) return;
    if (this.mode === "path") {
      this.advancePath(delta);
      return;
    }
    this.elapsed += delta;
    const t = Math.min(1, this.elapsed / this.duration);
    const e = easeFlight(this.flightEasing, t);

    // Spherical-ish blend: interpolate direction, then radius.
    const dir = this.startPos
      .clone()
      .normalize()
      .lerp(this.endPos.clone().normalize(), e)
      .normalize();
    const radius =
      this.startPos.length() +
      (this.endPos.length() - this.startPos.length()) * e;

    this.camera.position.copy(dir.multiplyScalar(radius));
    this.camera.lookAt(0, 0, 0);
    if (this.gazing) this.blendGaze(e);

    if (t >= 1) this.finishAnimated();
  }

  /**
   * Pitch and heading blended so far, once per update (and once for an instant
   * landing). Null when this flight did not ask for a gaze.
   */
  takeGaze(): FlightGaze | null {
    if (!this.gazeFresh) return null;
    this.gazeFresh = false;
    const pose = { pitch: this.pitchNow, heading: this.headingNow };
    if (!this.active) this.gazing = false;
    return pose;
  }

  private stopMoving(): void {
    this.active = false;
    this.mode = "idle";
    this.pendingDone = null;
    this.readyDone = null;
    this.pathHold = false;
    this.pathProgress = null;
    this.interrupted = false;
  }

  private advancePath(delta: number): void {
    if (!this.pathHold) this.pathElapsed += delta;
    const time = this.pathClockTime();
    if (!this.pathLoop && time >= this.pathDuration) {
      this.writeChannel(this.channels[0].length - 1);
      this.report(this.pathDuration);
      this.finishAnimated();
      return;
    }
    this.placeOnPath(time);
    this.report(time);
  }

  private pathClockTime(): number {
    const span = this.pathDuration;
    if (this.pathClock === "ease-in-out") {
      if (!(span > 0)) return 0;
      const u = Math.min(1, Math.max(0, this.pathElapsed / span));
      return cruiseEase(u) * span;
    }
    return easedPathTime(this.pathElapsed, this.pathEaseIn);
  }

  /** Wall-clock seconds that put the eased clock on `pathTime`. */
  private elapsedFor(pathTime: number): number {
    const span = this.pathDuration;
    if (!(span > 0)) return 0;
    if (this.pathClock !== "ease-in-out") return pathTime;
    const y = Math.min(1, Math.max(0, pathTime / span));
    return invertCruise(y) * span;
  }

  private report(time: number): void {
    if (time === this.pathReported) return;
    this.pathReported = time;
    this.pathProgress?.(time);
  }

  private placeOnPath(time: number): void {
    const count = this.channels[0].length;
    const knots = this.pathKnots;
    if (knots && !this.pathLoop && knots.length === count && count > 1) {
      const lastKnot = knots[count - 1];
      if (time >= lastKnot) {
        this.writeChannel(count - 1);
        return;
      }
      let index = 0;
      const segments = count - 1;
      while (index < segments - 1 && time >= knots[index + 1]) index += 1;
      const span = knots[index + 1] - knots[index];
      const t = span > 1e-8 ? (time - knots[index]) / span : 0;
      const values = this.channels.map((channel) =>
        sampleChannel(channel, index, Math.min(1, Math.max(0, t)), false)
      );
      this.writeValues(values[0], values[1], values[2], values[3], values[4]);
      return;
    }
    const segments = this.pathLoop ? count : count - 1;
    let local = time;
    if (this.pathLoop) {
      local = time % this.pathDuration;
      if (local < 0) local += this.pathDuration;
    }
    const scaled = (local / this.pathDuration) * segments;
    let index = Math.floor(scaled);
    let t = scaled - index;
    if (index >= segments) {
      index = 0;
      t = 0;
    }
    const values = this.channels.map((channel) =>
      sampleChannel(channel, index, t, this.pathLoop)
    );
    this.writeValues(values[0], values[1], values[2], values[3], values[4]);
  }

  private writeChannel(index: number): void {
    this.writeValues(
      this.channels[0][index],
      this.channels[1][index],
      this.channels[2][index],
      this.channels[3][index],
      this.channels[4][index]
    );
  }

  private writeValues(
    lat: number,
    lon: number,
    alt: number,
    pitch: number,
    heading: number
  ): void {
    this.camera.position.copy(latLngToVector3(lat, lon, alt));
    this.camera.lookAt(0, 0, 0);
    this.pitchNow = pitch;
    this.headingNow = heading;
    this.gazeFresh = true;
    this.gazing = true;
  }

  private finishInstant(): void {
    this.active = false;
    this.mode = "idle";
    this.controls.update();
    this.readyDone = this.pendingDone;
    this.pendingDone = null;
  }

  private finishAnimated(): void {
    this.active = false;
    this.mode = "idle";
    this.controls.enabled = true;
    this.controls.update();
    this.readyDone = this.pendingDone;
    this.pendingDone = null;
  }

  private blendGaze(e: number): void {
    this.pitchNow = this.startPitch + (this.endPitch - this.startPitch) * e;
    this.headingNow = lerpHeading(this.startHeading, this.endHeading, e);
    this.gazeFresh = true;
  }
}

function lerpHeading(from: number, to: number, t: number): number {
  let value = from + shortDelta(from, to) * t;
  value = ((((value + 180) % 360) + 360) % 360) - 180;
  return Math.abs(value) < 1e-8 ? 0 : value;
}

/** Signed shortest step from `from` to `to`, in (-180, 180]. */
function shortDelta(from: number, to: number): number {
  let delta = to - from;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  return delta;
}

/** Make a channel continuous so a spline does not cut across a wrap. */
function unwrapChannel(samples: number[]): number[] {
  if (samples.length === 0) return [];
  const out = [samples[0]];
  for (let i = 1; i < samples.length; i++) {
    out.push(out[i - 1] + shortDelta(out[i - 1], samples[i]));
  }
  return out;
}

function frameAt(
  samples: readonly number[],
  index: number,
  loop: boolean
): number {
  const count = samples.length;
  if (count === 0) return 0;
  if (!loop) {
    if (index < 0) return samples[0];
    if (index >= count) return samples[count - 1];
    return samples[index];
  }
  const close = shortDelta(samples[count - 1], samples[0]);
  const span = samples[count - 1] + close - samples[0];
  const turns = Math.floor(index / count);
  const i = index - turns * count;
  return samples[i] + turns * span;
}

function sampleChannel(
  samples: readonly number[],
  index: number,
  t: number,
  loop: boolean
): number {
  return catmull(
    frameAt(samples, index - 1, loop),
    frameAt(samples, index, loop),
    frameAt(samples, index + 1, loop),
    frameAt(samples, index + 2, loop),
    t
  );
}

/** Uniform Catmull-Rom between p1 and p2. t = 0 is p1, t = 1 is p2. */
function catmull(
  p0: number,
  p1: number,
  p2: number,
  p3: number,
  t: number
): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

/**
 * Path seconds earned by `elapsed` wall-clock seconds.
 * The first `easeIn` seconds follow the integral of smoothstep, so speed
 * starts at 0 and reaches the cruise speed with no jump. After that, path
 * time trails the clock by half the ease, and one wall second is one path second.
 */
function easedPathTime(elapsed: number, easeIn: number): number {
  const time = Math.max(0, elapsed);
  if (!(easeIn > 0) || time >= easeIn) {
    return easeIn > 0 ? time - easeIn * 0.5 : time;
  }
  const u = time / easeIn;
  const u2 = u * u;
  return easeIn * (u2 * u - 0.5 * u2 * u2);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Ease only the ends of a tour. The middle keeps nearly the pace each shot
 * asked for, so a caption stays up long enough to read, and the camera still
 * leaves and arrives gently.
 */
const CRUISE_SHOULDER = 0.15;

function smoothstepIntegral(u: number): number {
  return u * u * u - 0.5 * u * u * u * u;
}

function cruiseEase(t: number): number {
  const s = CRUISE_SHOULDER;
  const norm = 1 - s;
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  if (t < s) return (s * smoothstepIntegral(t / s)) / norm;
  if (t <= 1 - s) return (s * 0.5 + (t - s)) / norm;
  const u = (t - (1 - s)) / s;
  const down = 0.5 - smoothstepIntegral(1 - u);
  return (s * 0.5 + (1 - 2 * s) + s * down) / norm;
}

function invertCruise(y: number): number {
  if (y <= 0) return 0;
  if (y >= 1) return 1;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (cruiseEase(mid) < y) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * How long a straight flight should take, from the straight-line gap
 * between the start and the landing (globe units). A short hop stays
 * quick. Orbit to a city takes long enough for the photo to start,
 * and never so long that the trip feels stuck.
 */
export function flightDurationSeconds(span: number): number {
  if (!(span > 0)) return 0.9;
  return Math.min(2.6, Math.max(0.9, 0.85 + span * 0.95));
}

/**
 * Seconds of a fly-to to apply this frame.
 * A path may use a stalled slice, up to a quarter of a second, so a tour
 * does not fall behind. A straight flight steps at most a tenth of a
 * second, so one hitch does not skip ahead and a slow machine still arrives.
 */
export function flightFrameSeconds(delta: number, onPath: boolean): number {
  const safe = Math.min(0.25, Math.max(0, delta));
  if (onPath) return safe;
  // A tenth of a second keeps one hitch from leaping, and a slow
  // machine still finishes the flight instead of creeping.
  return Math.min(safe, 0.1);
}

/** Map flight progress in 0..1 to how far the camera has moved. */
function easeFlight(kind: FlightEasing, t: number): number {
  if (kind === "linear") return t;
  if (kind === "ease-in") return t * t * t;
  if (kind === "ease-out") {
    const remaining = 1 - t;
    return 1 - remaining * remaining * remaining;
  }
  return easeInOutCubic(t);
}
