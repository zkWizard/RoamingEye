import { PITCH_3D_DEG } from "../lib/cameraPose";
import type { CameraKeyframe } from "./CameraFlyer";

/** One revolution. Slow enough that a screen recording reads as a turn, not a spin. */
export const ORBIT_PERIOD_SEC = 32;
/** Standstill to cruise, so the circle does not jerk when it starts. */
const ORBIT_EASE_SEC = 1.8;
/**
 * Below this pitch a heading change does not move the picture (the eye sits
 * on the straight-down ray). Ease up to the 3D tilt, then circle.
 */
const ORBIT_MIN_PITCH = 12;
const ORBIT_STEPS = 8;

/**
 * Samples for one closed turn around `pose`, holding lat, lon, alt, and pitch.
 * Heading advances a full turn. The first sample is the pose itself, so play
 * starts without a jump.
 */
export function orbitKeyframes(
  pose: CameraKeyframe,
  pitch = pose.pitch
): CameraKeyframe[] {
  const frames: CameraKeyframe[] = [];
  for (let step = 0; step < ORBIT_STEPS; step++) {
    frames.push({
      lat: pose.lat,
      lon: pose.lon,
      alt: pose.alt,
      pitch,
      heading: pose.heading + (360 * step) / ORBIT_STEPS,
    });
  }
  return frames;
}

/** The slice of {@link CameraFlyer} an orbit needs. Tests pass a stub. */
export interface OrbitDriver {
  armGaze(pitch: number, heading: number): void;
  flyTo(
    lat: number,
    lon: number,
    distance: number,
    duration?: number,
    gaze?: { pitch: number; heading: number },
    onDone?: () => void
  ): void;
  flyPath(
    frames: readonly CameraKeyframe[],
    duration?: number,
    options?: { loop?: boolean; easeIn?: number }
  ): void;
}

export interface OrbitHost {
  flyer: OrbitDriver;
  pose(): CameraKeyframe;
  announce(message: string): void;
}

/**
 * Circle the current ground point at its current tilt. From a straight-down
 * view, ease to the 3D tilt first so the circle is visible, then loop until
 * the caller cancels the flyer.
 */
export function startOrbit(host: OrbitHost): void {
  const pose = host.pose();
  const pitch = pose.pitch >= ORBIT_MIN_PITCH ? pose.pitch : PITCH_3D_DEG;
  const play = (): void => {
    const now = host.pose();
    host.flyer.flyPath(
      orbitKeyframes({ ...now, pitch }, pitch),
      ORBIT_PERIOD_SEC,
      {
        loop: true,
        easeIn: ORBIT_EASE_SEC,
      }
    );
  };
  if (pose.pitch < ORBIT_MIN_PITCH) {
    host.flyer.armGaze(pose.pitch, pose.heading);
    host.flyer.flyTo(
      pose.lat,
      pose.lon,
      pose.alt,
      1.7,
      { pitch, heading: pose.heading },
      play
    );
  } else {
    play();
  }
  host.announce("Circling this place. Drag, scroll, or tap the globe to stop.");
}
