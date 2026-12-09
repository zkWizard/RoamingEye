import { describe, expect, it } from "vitest";
import { createCameraHandoff } from "./cameraHandoff";

describe("camera handoff", () => {
  it("lets a story, tour, or search take the camera from a follow", () => {
    const handoff = createCameraHandoff();
    const released: string[] = [];
    handoff.install({
      releaseFollow: () => released.push("release"),
      endStory: () => released.push("end"),
    });
    const ticket = handoff.beginFollow();
    handoff.followEngaged();
    handoff.claimFlight();
    expect(released).toEqual(["release"]);
    expect(handoff.finishFollow(ticket)).toBe(false);
  });

  it("drops a follow that is still loading when a flight starts", () => {
    const handoff = createCameraHandoff();
    let released = 0;
    handoff.install({
      releaseFollow: () => {
        released += 1;
      },
      endStory: () => undefined,
    });
    const ticket = handoff.beginFollow();
    handoff.claimFlight();
    expect(released).toBe(1);
    expect(handoff.finishFollow(ticket)).toBe(false);
  });

  it("keeps a follow that was asked for while a story was already playing", () => {
    const handoff = createCameraHandoff();
    const ended: string[] = [];
    handoff.install({
      releaseFollow: () => undefined,
      endStory: () => ended.push("end"),
    });
    handoff.setStoryPlaying(true);
    handoff.claimFlight();
    const ticket = handoff.beginFollow();
    expect(handoff.finishFollow(ticket)).toBe(true);
    handoff.followEngaged();
    expect(ended).toEqual(["end"]);
  });

  it("does not end a story when nothing is playing", () => {
    const handoff = createCameraHandoff();
    let ended = 0;
    handoff.install({
      releaseFollow: () => undefined,
      endStory: () => {
        ended += 1;
      },
    });
    handoff.followEngaged();
    expect(ended).toBe(0);
  });

  it("ends the story once when follow lands", () => {
    const handoff = createCameraHandoff();
    let ended = 0;
    handoff.install({
      releaseFollow: () => undefined,
      endStory: () => {
        ended += 1;
      },
    });
    handoff.setStoryPlaying(true);
    handoff.followEngaged();
    handoff.followEngaged();
    expect(ended).toBe(1);
  });

  it("lets the next follow start after a failed lookup", () => {
    const handoff = createCameraHandoff();
    const first = handoff.beginFollow();
    handoff.cancelPending();
    expect(handoff.finishFollow(first)).toBe(false);
    const second = handoff.beginFollow();
    expect(handoff.finishFollow(second)).toBe(true);
  });

  it("does not let a later story shot cancel a follow the reader just asked for", () => {
    const handoff = createCameraHandoff();
    handoff.setStoryPlaying(true);
    handoff.claimFlight();
    const ticket = handoff.beginFollow();
    // The story's own shots must not call claimFlight again.
    expect(handoff.finishFollow(ticket)).toBe(true);
  });
});
