import { buildTourPath, shotAt, type TourSample } from "../lib/tourPath";
import type { Story } from "../lib/stories";
import {
  sceneForStory,
  type SceneEasing,
  type SceneKeyframe,
} from "../lib/scenes";

/**
 * Plays a story as one eased spline. CameraFlyer flies the path. The host
 * applies each shot's layer, look, and month when the camera arrives, and
 * the story card shows that shot's caption. Pause holds the path. Next jumps
 * to the following stop, and Back returns to the previous one. Reduced
 * motion lands once, on the story's place, with no flight.
 *
 * A host with no spline player still gets one straight flight per shot, so
 * an older hook keeps working.
 */

export interface SceneFlight {
  lat: number;
  lon: number;
  alt: number;
  tilt: number;
  heading: number;
  duration: number;
  easing: SceneEasing;
  onDone?: () => void;
}

/** The path a host hands to CameraFlyer. Altitude is the story's own unit. */
export interface TourPathCue {
  frames: readonly TourSample[];
  knots: readonly number[];
  duration: number;
  onDone?: () => void;
}

export type TourPhase = "playing" | "paused" | "ended";

export interface ScenePlaybackHost {
  reduceMotion: boolean;
  /** Layer, overlays, look, and the month this shot opens on. */
  applyBeat(story: Story, beat: SceneKeyframe, index: number): void;
  caption(text: string): void;
  /** Put back a look the tour changed. */
  restore(): void;
  fly(cue: SceneFlight): void;
  /** One spline through every shot. `onTime` is path time, in seconds. */
  playPath?(cue: TourPathCue, onTime: (seconds: number) => void): void;
  /** Freeze or continue the spline. */
  holdPath?(held: boolean): void;
  /** Jump to a path time. Reaching the end finishes the tour. */
  seekPath?(seconds: number): void;
  /** Playing, paused, or finished, so the card can name its buttons. */
  phase?(phase: TourPhase): void;
  /** Shot on screen, 0-based, and how many the tour has. */
  shot?(index: number, count: number): void;
  /** The last shot has landed. */
  done?(): void;
}

export interface ScenePlayback {
  stop(): void;
  pause(): void;
  resume(): void;
  /** Jump to the next shot. False when this was already the last one. */
  skip(): boolean;
  /** Jump to the previous shot. False when this is already the first one. */
  back(): boolean;
  /** The reader took the camera. The tour ends without putting the look back. */
  interrupt(): void;
  readonly paused: boolean;
  readonly ended: boolean;
}

export function playScene(
  story: Story,
  host: ScenePlaybackHost
): ScenePlayback {
  let stopped = false;
  let ended = false;
  let paused = false;
  const stop = (): void => {
    if (stopped) return;
    stopped = true;
    host.restore();
  };
  const finish = (): void => {
    if (stopped || ended) return;
    ended = true;
    paused = false;
    host.phase?.("ended");
    host.done?.();
  };
  const controls = (
    skip: () => boolean,
    back: () => boolean,
    hold: (held: boolean) => void
  ): ScenePlayback => ({
    stop,
    pause: () => {
      if (stopped || ended || paused) return;
      paused = true;
      hold(true);
      host.phase?.("paused");
    },
    resume: () => {
      if (stopped || ended || !paused) return;
      paused = false;
      hold(false);
      host.phase?.("playing");
    },
    skip: () => {
      if (stopped || ended) return false;
      return skip();
    },
    back: () => {
      if (stopped || ended) return false;
      return back();
    },
    interrupt: () => {
      if (stopped || ended) return;
      ended = true;
      paused = false;
      host.phase?.("ended");
    },
    get paused() {
      return paused;
    },
    get ended() {
      return ended;
    },
  });

  const frames = sceneForStory(story.id)?.keyframes ?? [];
  if (frames.length === 0 || host.reduceMotion || !host.playPath) {
    playStraight(story, frames, host, finish, () => stopped);
    return controls(
      () => false,
      () => false,
      () => undefined
    );
  }

  const path = buildTourPath(frames);
  let index = 0;
  const show = (next: number): void => {
    if (stopped || ended || next === index) return;
    index = next;
    const frame = frames[index];
    host.caption(frame.caption.text);
    host.shot?.(index, frames.length);
    host.applyBeat(story, frame, index);
  };
  host.phase?.("playing");
  host.caption(frames[0].caption.text);
  host.shot?.(0, frames.length);
  host.applyBeat(story, frames[0], 0);
  host.playPath(
    {
      frames: path.frames,
      knots: path.knots,
      duration: path.duration,
      onDone: finish,
    },
    (seconds) => show(shotAt(path.knots, seconds))
  );

  return controls(
    () => {
      const next = index + 1;
      if (!host.seekPath || next >= frames.length) {
        if (host.seekPath) host.seekPath(path.duration);
        else finish();
        return false;
      }
      host.seekPath(path.knots[next]);
      return true;
    },
    () => {
      const prev = index - 1;
      if (!host.seekPath || prev < 0) return false;
      host.seekPath(path.knots[prev]);
      return true;
    },
    (held) => host.holdPath?.(held)
  );
}

/** One landing, or one straight flight per shot when there is no spline. */
function playStraight(
  story: Story,
  frames: readonly SceneKeyframe[],
  host: ScenePlaybackHost,
  finish: () => void,
  isStopped: () => boolean
): void {
  if (frames.length === 0) {
    const beat = stillBeat(story);
    host.phase?.("playing");
    host.caption(story.blurb);
    host.shot?.(0, 1);
    host.applyBeat(story, beat, 0);
    host.fly({ ...flightFrom(beat, 0), onDone: finish });
    return;
  }

  if (host.reduceMotion) {
    const settle =
      frames.find(
        (frame) =>
          frame.camera.lat === story.camera.lat &&
          frame.camera.lon === story.camera.lon
      ) ?? frames[frames.length - 1];
    host.phase?.("playing");
    host.caption(frames[0].caption.text);
    host.shot?.(0, frames.length);
    host.applyBeat(story, frames[0], 0);
    host.fly({ ...flightFrom(settle, 0), onDone: finish });
    return;
  }

  let index = 0;
  const step = (): void => {
    if (isStopped()) return;
    const frame = frames[index];
    host.caption(frame.caption.text);
    host.shot?.(index, frames.length);
    host.applyBeat(story, frame, index);
    host.fly({
      ...flightFrom(frame, frame.tilt),
      duration: frame.caption.duration,
      easing: frame.caption.easing,
      onDone: () => {
        if (isStopped()) return;
        index += 1;
        if (index < frames.length) step();
        else finish();
      },
    });
  };
  host.phase?.("playing");
  step();
}

function flightFrom(frame: SceneKeyframe, tilt: number): SceneFlight {
  return {
    lat: frame.camera.lat,
    lon: frame.camera.lon,
    alt: frame.camera.alt,
    tilt,
    heading: tilt === 0 ? 0 : frame.heading,
    duration: frame.caption.duration,
    easing: frame.caption.easing,
  };
}

/** One still frame for a story that has no scene yet. */
function stillBeat(story: Story): SceneKeyframe {
  return {
    camera: story.camera,
    heading: 0,
    tilt: 0,
    look: "natural",
    layers: { base: story.layer, overlays: story.overlays },
    time: story.from,
    caption: {
      text: story.blurb,
      duration: 1.4,
      easing: "ease-in-out",
    },
  };
}
