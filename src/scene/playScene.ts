import type { Story } from "../lib/stories";
import {
  sceneForStory,
  type SceneEasing,
  type SceneKeyframe,
} from "../lib/scenes";

/**
 * Plays a story as a sequence of eased flights. CameraFlyer flies each shot.
 * The host applies the shot's layer, look, and month, and the story card
 * shows the caption. Reduced motion lands once, on the story's place, with
 * no flight.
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

export interface ScenePlaybackHost {
  reduceMotion: boolean;
  /** Layer, overlays, look, and the month this shot opens on. */
  applyBeat(story: Story, beat: SceneKeyframe, index: number): void;
  caption(text: string): void;
  /** Put back a look the tour changed. */
  restore(): void;
  fly(cue: SceneFlight): void;
  /** Shot on screen, 0-based, and how many the tour has. */
  shot?(index: number, count: number): void;
  /** The last shot has landed. */
  done?(): void;
}

export interface ScenePlayback {
  stop(): void;
}

export function playScene(
  story: Story,
  host: ScenePlaybackHost
): ScenePlayback {
  let stopped = false;
  let ended = false;
  const stop = (): void => {
    if (stopped) return;
    stopped = true;
    host.restore();
  };
  const finish = (): void => {
    if (stopped || ended) return;
    ended = true;
    host.done?.();
  };

  const frames = sceneForStory(story.id)?.keyframes ?? [];
  if (frames.length === 0) {
    const beat = stillBeat(story);
    host.caption(story.blurb);
    host.shot?.(0, 1);
    host.applyBeat(story, beat, 0);
    host.fly({ ...flightFrom(beat, 0), onDone: finish });
    return { stop };
  }

  if (host.reduceMotion) {
    const settle =
      frames.find(
        (frame) =>
          frame.camera.lat === story.camera.lat &&
          frame.camera.lon === story.camera.lon
      ) ?? frames[frames.length - 1];
    host.caption(frames[0].caption.text);
    host.shot?.(0, frames.length);
    host.applyBeat(story, frames[0], 0);
    host.fly({ ...flightFrom(settle, 0), onDone: finish });
    return { stop };
  }

  let index = 0;
  const step = (): void => {
    if (stopped) return;
    const frame = frames[index];
    host.caption(frame.caption.text);
    host.shot?.(index, frames.length);
    host.applyBeat(story, frame, index);
    host.fly({
      ...flightFrom(frame, frame.tilt),
      duration: frame.caption.duration,
      easing: frame.caption.easing,
      onDone: () => {
        if (stopped) return;
        index += 1;
        if (index < frames.length) step();
        else finish();
      },
    });
  };
  step();
  return { stop };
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
