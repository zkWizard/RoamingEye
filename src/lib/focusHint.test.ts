import { describe, expect, it } from "vitest";
import {
  closePhotoLoadFailed,
  closePhotoPaintedSharp,
  countInViewLoading,
  FOCUS_HINT_FAIL_GRACE_MS,
  FOCUS_HINT_SETTLE_MS,
  photoStillSharpening,
  zoomFromCartographicSpan,
} from "./focusHint";

describe("photoStillSharpening", () => {
  const close = {
    metresPerPixel: 40,
    inViewLoading: 3,
    waitingMs: 1200,
    settled: false,
  };

  it("waits while close tiles in view are still loading", () => {
    expect(photoStillSharpening(close)).toBe(true);
  });

  it("hides once the tiles in view have settled", () => {
    expect(photoStillSharpening({ ...close, inViewLoading: 0 })).toBe(false);
  });

  it("keeps waiting when the close-up tiles are not painted yet", () => {
    expect(
      photoStillSharpening({
        ...close,
        inViewLoading: 0,
        closePhotoSharp: false,
      })
    ).toBe(true);
  });

  it("hides once the close-up tiles are painted", () => {
    expect(
      photoStillSharpening({
        ...close,
        inViewLoading: 0,
        closePhotoSharp: true,
      })
    ).toBe(false);
    expect(
      photoStillSharpening({
        ...close,
        inViewLoading: 2,
        closePhotoSharp: true,
      })
    ).toBe(false);
  });

  it("hides after the wait cap even if a distant tile is still loading", () => {
    expect(
      photoStillSharpening({ ...close, waitingMs: FOCUS_HINT_SETTLE_MS })
    ).toBe(false);
  });

  it("clears the wait when the close photo cannot load", () => {
    expect(photoStillSharpening({ ...close, loadFailed: true })).toBe(false);
  });

  it("clears a failed close photo before the wait cap", () => {
    const failedForMs = FOCUS_HINT_FAIL_GRACE_MS;
    expect(failedForMs).toBeLessThan(FOCUS_HINT_SETTLE_MS);
    const loadFailed = closePhotoLoadFailed({
      closeImageryFailed: true,
      inViewLoading: 0,
      failedForMs,
      sharp: false,
    });
    expect(loadFailed).toBe(true);
    expect(
      photoStillSharpening({
        ...close,
        inViewLoading: 0,
        waitingMs: 4000,
        closePhotoSharp: false,
        loadFailed,
      })
    ).toBe(false);
  });

  it("keeps waiting through the quiet gap before street tiles load", () => {
    expect(
      closePhotoLoadFailed({
        closeImageryFailed: false,
        inViewLoading: 0,
        failedForMs: FOCUS_HINT_FAIL_GRACE_MS + 500,
        sharp: false,
      })
    ).toBe(false);
    expect(
      photoStillSharpening({
        ...close,
        inViewLoading: 0,
        waitingMs: 2500,
        closePhotoSharp: false,
      })
    ).toBe(true);
  });

  it("keeps waiting while a failed close photo still has tiles loading", () => {
    expect(
      closePhotoLoadFailed({
        closeImageryFailed: true,
        inViewLoading: 2,
        failedForMs: FOCUS_HINT_FAIL_GRACE_MS + 500,
        sharp: false,
      })
    ).toBe(false);
  });

  it("stays hidden after a stall already settled the wait", () => {
    expect(photoStillSharpening({ ...close, settled: true })).toBe(false);
  });

  it("stays off from a wide view", () => {
    expect(photoStillSharpening({ ...close, metresPerPixel: 800 })).toBe(false);
  });
});

describe("countInViewLoading", () => {
  it("ignores a loading tile the camera cannot see", () => {
    expect(
      countInViewLoading([
        { traversal: { inFrustum: true, used: true } },
        { traversal: { inFrustum: false, used: false } },
      ])
    ).toBe(1);
  });

  it("counts a tile with no view flags so a missing flag cannot hide a real wait", () => {
    expect(countInViewLoading([{}])).toBe(1);
  });
});

describe("closePhotoPaintedSharp", () => {
  it("reads a city tile span as a close zoom", () => {
    const z15 = (Math.PI * 2) / 2 ** 15;
    expect(zoomFromCartographicSpan(z15)).toBeCloseTo(15, 5);
    expect(zoomFromCartographicSpan(360 / 2 ** 6)).toBeCloseTo(6, 5);
  });

  it("stays unsharp while the city canvas or painted photo zoom is still coarse", () => {
    expect(
      closePhotoPaintedSharp({
        metresPerPixel: 8,
        neededZoom: 16,
        paintedZoom: 5,
        requestedZoom: 10,
        hasPicture: true,
        photoResolution: 512,
      })
    ).toBe(false);
    expect(
      closePhotoPaintedSharp({
        metresPerPixel: 8,
        neededZoom: 16,
        paintedZoom: 10,
        requestedZoom: 16,
        hasPicture: true,
        photoResolution: 512,
      })
    ).toBe(false);
    expect(
      closePhotoPaintedSharp({
        metresPerPixel: 8,
        neededZoom: 17,
        paintedZoom: 13,
        requestedZoom: 16,
        hasPicture: true,
        photoResolution: 512,
      })
    ).toBe(false);
    expect(
      closePhotoPaintedSharp({
        metresPerPixel: 8,
        neededZoom: 16,
        paintedZoom: 16,
        requestedZoom: 16,
        hasPicture: true,
        photoResolution: 256,
      })
    ).toBe(false);
  });

  it("clears a readable city photo one step before the last street tile", () => {
    expect(
      closePhotoPaintedSharp({
        metresPerPixel: 2.4,
        neededZoom: 17,
        paintedZoom: 14,
        requestedZoom: 16,
        hasPicture: true,
        photoResolution: 512,
      })
    ).toBe(true);
  });

  it("is sharp once the painted city photo tiles match the view", () => {
    expect(
      closePhotoPaintedSharp({
        metresPerPixel: 8,
        neededZoom: 17,
        paintedZoom: 15,
        requestedZoom: 16,
        hasPicture: true,
        photoResolution: 512,
      })
    ).toBe(true);
    expect(
      closePhotoPaintedSharp({
        metresPerPixel: 8,
        neededZoom: 16,
        paintedZoom: 16,
        requestedZoom: 16,
        hasPicture: true,
        photoResolution: 512,
      })
    ).toBe(true);
  });

  it("stays unsharp when the look-at has a requested zoom and no painted photo", () => {
    expect(
      closePhotoPaintedSharp({
        metresPerPixel: 8,
        neededZoom: 16,
        paintedZoom: null,
        requestedZoom: 16,
        hasPicture: true,
        photoResolution: 512,
        inViewLoading: 0,
      })
    ).toBe(false);
  });

  it("clears a readable city photo once the tiles in view have arrived", () => {
    expect(
      closePhotoPaintedSharp({
        metresPerPixel: 8,
        neededZoom: 16,
        paintedZoom: null,
        requestedZoom: null,
        hasPicture: true,
        photoResolution: 512,
        inViewLoading: 0,
      })
    ).toBe(true);
    expect(
      closePhotoPaintedSharp({
        metresPerPixel: 8,
        neededZoom: 16,
        paintedZoom: null,
        requestedZoom: null,
        hasPicture: true,
        photoResolution: 512,
        inViewLoading: 2,
      })
    ).toBe(false);
  });
});
