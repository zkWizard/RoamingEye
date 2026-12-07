import type { SceneKeyframe } from "./scenes";

/**
 * One camera sample on a tour. `alt` is the height above the globe, the same
 * number a story camera stores. `pitch` is degrees up from straight down.
 * `heading` is degrees clockwise from north.
 */
export interface TourSample {
  lat: number;
  lon: number;
  alt: number;
  pitch: number;
  heading: number;
}

/**
 * A story's shots as one path. `knots[i]` is the path time, in seconds, when
 * the camera arrives on shot `i` and that shot's caption, layer, and month
 * take over. `duration` is when the tour is over, after the last shot has
 * held for its own caption time. The camera eases through the samples; it
 * does not stop on the shots in between.
 */
export interface TourPath {
  frames: TourSample[];
  knots: number[];
  duration: number;
}

/** Turn scene shots into one spline. An empty scene is an empty path. */
export function buildTourPath(frames: readonly SceneKeyframe[]): TourPath {
  const knots: number[] = [];
  let duration = 0;
  const samples: TourSample[] = [];
  for (const frame of frames) {
    knots.push(duration);
    const leg = frame.caption.duration;
    duration += Number.isFinite(leg) && leg > 0 ? leg : 0;
    samples.push({
      lat: frame.camera.lat,
      lon: frame.camera.lon,
      alt: frame.camera.alt,
      pitch: frame.tilt,
      heading: frame.heading,
    });
  }
  return { frames: samples, knots, duration };
}

/**
 * Which shot is on screen at `seconds` of path time. The shot stays up from
 * the moment the camera arrives until the next arrival.
 */
export function shotAt(knots: readonly number[], seconds: number): number {
  if (knots.length === 0) return 0;
  const time = Number.isFinite(seconds) ? seconds : 0;
  let index = 0;
  for (let i = 1; i < knots.length; i++) {
    if (time + 1e-4 >= knots[i]) index = i;
  }
  return index;
}
