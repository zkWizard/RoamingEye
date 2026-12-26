import { describe, expect, it } from "vitest";
import {
  initialPostcardState,
  reducePostcard,
  type PostcardState,
} from "./postcardState";

function openTokyo(): PostcardState {
  return reducePostcard(initialPostcardState(), {
    type: "open",
    title: "Tokyo",
  });
}

describe("reducePostcard", () => {
  it("starts closed on the dark frame", () => {
    expect(initialPostcardState()).toEqual({
      open: false,
      frame: "dark",
      title: "Earth",
      caption: "",
      status: "idle",
      message: "",
    });
  });

  it("opens with the given title and a rendering status", () => {
    const state = openTokyo();
    expect(state.open).toBe(true);
    expect(state.title).toBe("Tokyo");
    expect(state.caption).toBe("");
    expect(state.status).toBe("rendering");
  });

  it("says the postcard is being made while the preview draws", () => {
    const state = reducePostcard(openTokyo(), { type: "render-start" });
    expect(state.status).toBe("rendering");
    expect(state.message).toBe("Making your postcard...");
  });

  it("keeps the last frame when reopened and clears the caption", () => {
    let state = openTokyo();
    state = reducePostcard(state, { type: "set-frame", frame: "light" });
    state = reducePostcard(state, {
      type: "set-caption",
      caption: "Greetings from Tokyo!",
    });
    state = reducePostcard(state, { type: "close" });
    state = reducePostcard(state, { type: "open", title: "Osaka" });
    expect(state.frame).toBe("light");
    expect(state.title).toBe("Osaka");
    expect(state.caption).toBe("");
  });

  it("closes and ignores a second close", () => {
    const closed = reducePostcard(openTokyo(), { type: "close" });
    expect(closed.open).toBe(false);
    expect(closed.status).toBe("idle");
    expect(reducePostcard(closed, { type: "close" })).toBe(closed);
  });

  it("changes the frame only while open", () => {
    const closed = initialPostcardState();
    expect(reducePostcard(closed, { type: "set-frame", frame: "bleed" })).toBe(
      closed
    );
    const next = reducePostcard(openTokyo(), {
      type: "set-frame",
      frame: "bleed",
    });
    expect(next.frame).toBe("bleed");
    expect(next.status).toBe("rendering");
  });

  it("clips an edited title and caption", () => {
    let state = openTokyo();
    state = reducePostcard(state, {
      type: "set-title",
      title: `  ${"A".repeat(80)}  `,
    });
    state = reducePostcard(state, {
      type: "set-caption",
      caption: "Greetings from Tokyo!  ",
    });
    expect(state.title).toHaveLength(60);
    expect(state.caption).toBe("Greetings from Tokyo!");
  });

  it("records a successful copy and a blocked clipboard", () => {
    let state = reducePostcard(openTokyo(), { type: "render-ready" });
    state = reducePostcard(state, { type: "copied" });
    expect(state.status).toBe("copied");
    expect(state.message).toBe("Image copied");
    state = reducePostcard(state, { type: "copy-blocked" });
    expect(state.status).toBe("copy-blocked");
    expect(state.message).toBe(
      "Couldn't copy the image. Download the PNG instead."
    );
  });

  it("ignores copy and fail actions after close", () => {
    const closed = reducePostcard(openTokyo(), { type: "close" });
    expect(reducePostcard(closed, { type: "copied" })).toBe(closed);
    expect(reducePostcard(closed, { type: "fail", message: "Nope" })).toBe(
      closed
    );
  });

  it("stores a render failure message", () => {
    const state = reducePostcard(openTokyo(), {
      type: "fail",
      message: "Couldn't read the globe. Try again.",
    });
    expect(state.status).toBe("error");
    expect(state.message).toBe("Couldn't read the globe. Try again.");
  });
});
