/**
 * Follow snaps the camera onto the station after every other move.
 * A story, a tour, an Ask fly-to, or a city search has to take the
 * camera back first, and a follow that lands while a story is open
 * has to end that story.
 *
 * A follow that is still loading keeps the ticket from beginFollow.
 * A flight that starts in between bumps the epoch, so the late
 * follow does not steal the view.
 */

export interface CameraHandoffHooks {
  /** Hide the follow card, drop the orbit, and give the camera back. */
  releaseFollow(): void;
  /** Close a story that is still open. */
  endStory(): void;
}

export interface CameraHandoff {
  install(hooks: CameraHandoffHooks): void;
  /** A story, tour, Ask fly-to, or city search is taking the camera. */
  claimFlight(): void;
  /** Follow started loading. Pass the returned ticket to finishFollow. */
  beginFollow(): number;
  /**
   * True when this follow may take the camera. False when a flight
   * claimed it while the catalog was loading.
   */
  finishFollow(ticket: number): boolean;
  /** The station follow is on. Ends a story that is still open. */
  followEngaged(): void;
  /** Follow stopped, or the card was closed. */
  followReleased(): void;
  /** A lookup failed before follow started. Leaves an active follow alone. */
  cancelPending(): void;
  setStoryPlaying(playing: boolean): void;
}

export function createCameraHandoff(): CameraHandoff {
  let epoch = 0;
  let pending = false;
  let following = false;
  let storyPlaying = false;
  let releaseFollow = (): void => {};
  let endStory = (): void => {};

  return {
    install(hooks) {
      releaseFollow = hooks.releaseFollow;
      endStory = hooks.endStory;
    },
    claimFlight() {
      if (pending || following) epoch += 1;
      pending = false;
      following = false;
      releaseFollow();
    },
    beginFollow() {
      pending = true;
      return epoch;
    },
    finishFollow(ticket) {
      return ticket === epoch && pending;
    },
    followEngaged() {
      pending = false;
      following = true;
      if (!storyPlaying) return;
      storyPlaying = false;
      endStory();
    },
    followReleased() {
      pending = false;
      following = false;
    },
    cancelPending() {
      pending = false;
    },
    setStoryPlaying(playing) {
      storyPlaying = playing;
    },
  };
}

/** The one handoff the globe and the station share. */
export const cameraHandoff = createCameraHandoff();
