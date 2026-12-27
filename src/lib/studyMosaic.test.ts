import { describe, expect, it } from "vitest";
import {
  StudyMosaicQueue,
  studyCloseUpAfterDownloadFail,
  studyCloseUpAfterEmptyPick,
  studyCloseUpKeepsPhoto,
  studyMeshMatchesView,
  studyMosaicFailureOnChip,
  studyMosaicMayCrop,
  studyMosaicMaySettle,
} from "./studyMosaic";

const drawn = { south: 35.9, west: -114.9, north: 36.3, east: -114.4 };
const cropped = { south: 36.0, west: -114.8, north: 36.2, east: -114.5 };

describe("study mosaic queue", () => {
  it("does not crop or settle the first day", () => {
    expect(studyMosaicMayCrop(true)).toBe(false);
    expect(studyMosaicMaySettle(true)).toBe(false);
    expect(studyMosaicMayCrop(false)).toBe(true);
    expect(studyMosaicMaySettle(false)).toBe(true);
  });

  it("keeps the failure line off the chip when a photo is queued or already painted", () => {
    expect(
      studyMosaicFailureOnChip({
        queued: true,
        painted: false,
        aborted: false,
      })
    ).toBe(false);
    expect(
      studyMosaicFailureOnChip({
        queued: false,
        painted: true,
        aborted: false,
      })
    ).toBe(false);
    expect(
      studyMosaicFailureOnChip({
        queued: false,
        painted: false,
        aborted: true,
      })
    ).toBe(false);
    expect(
      studyMosaicFailureOnChip({
        queued: false,
        painted: false,
        aborted: false,
      })
    ).toBe(true);
  });

  it("asks a photo to paint on a mesh that matches its own box", () => {
    expect(studyMeshMatchesView(drawn, drawn)).toBe(true);
    expect(studyMeshMatchesView(cropped, drawn)).toBe(false);
    expect(studyMeshMatchesView(undefined, drawn)).toBe(false);
  });

  it("holds the finished photo behind the first day and keeps a failed first day off the chip", () => {
    const queue = new StudyMosaicQueue<string>();
    expect(queue.start({ seq: 1, partial: true, payload: "first day" })).toBe(
      "start"
    );
    expect(
      queue.start({ seq: 1, partial: false, payload: "finished photo" })
    ).toBe("queue");
    expect(queue.failureOnChip(false)).toBe(false);
    const next = queue.finish();
    expect(next?.payload).toBe("finished photo");
    expect(next?.partial).toBe(false);
    expect(queue.start(next!)).toBe("start");
    queue.painted = true;
    queue.finish();
    expect(queue.failureOnChip(false)).toBe(false);
  });

  it("keeps a close-up photo only for the same area", () => {
    expect(studyCloseUpKeepsPhoto(drawn, drawn)).toBe(true);
    expect(studyCloseUpKeepsPhoto(drawn, cropped)).toBe(false);
    expect(studyCloseUpKeepsPhoto(undefined, drawn)).toBe(false);
  });

  it("clears loading when the last download for this resolve fails", () => {
    expect(
      studyCloseUpAfterDownloadFail({
        aborted: false,
        queued: false,
        pickRunning: false,
        paintedThisResolve: false,
      })
    ).toEqual({ showFailure: true, clearLoading: true });
    expect(
      studyCloseUpAfterDownloadFail({
        aborted: false,
        queued: false,
        pickRunning: false,
        paintedThisResolve: true,
      })
    ).toEqual({ showFailure: false, clearLoading: true });
  });

  it("does not flash a partial failure while the pick is still running", () => {
    expect(
      studyCloseUpAfterDownloadFail({
        aborted: false,
        queued: false,
        pickRunning: true,
        paintedThisResolve: false,
      })
    ).toEqual({ showFailure: false, clearLoading: false });
  });

  it("shows a failure when the pick ends with nothing and the partial also failed", () => {
    expect(
      studyCloseUpAfterEmptyPick({
        partialStarted: true,
        partialBusy: false,
        paintedThisResolve: false,
        partialFailed: true,
      })
    ).toBe("fail");
    expect(
      studyCloseUpAfterEmptyPick({
        partialStarted: true,
        partialBusy: true,
        paintedThisResolve: false,
        partialFailed: false,
      })
    ).toBe("wait");
    expect(
      studyCloseUpAfterEmptyPick({
        partialStarted: true,
        partialBusy: false,
        paintedThisResolve: true,
        partialFailed: false,
      })
    ).toBe("keep");
  });
});
