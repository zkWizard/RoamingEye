import { describe, expect, it } from "vitest";
import { closePhotoPaintedSharp } from "../lib/focusHint";
import { hashPictureFields, photoShowingOnDock } from "../lib/hashPicture";
import { regionProgressSentence } from "../lib/regionSummary";
import { scenePartialFill, SCENE_LAYERS } from "../lib/sceneSelection";
import {
  studyCloseUpAfterDownloadFail,
  studyCloseUpAfterEmptyPick,
  studyCloseUpKeepsPhoto,
  studyMosaicFailureOnChip,
  studyMosaicMayCrop,
} from "../lib/studyMosaic";
import { decodeViewState } from "../lib/viewState";

describe("Batch 7 live QA", () => {
  it("keeps a photo link on the satellite picture while the close tiles load", () => {
    expect(
      photoShowingOnDock({
        photoBase: false,
        closePhoto: false,
        satelliteDock: false,
        linkedPhoto: true,
      })
    ).toBe(true);
    expect(hashPictureFields({ layer: "ndvi", photoShowing: true })).toEqual({
      photo: true,
    });
    expect(decodeViewState("#photo=1").photo).toBe(true);
  });

  it("does not call a look-at sharp before its photo is painted", () => {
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

  it("keeps the earlier-years line while a region sample is still open", () => {
    const months = Array.from({ length: 72 }, (_, index) => ({
      year: 2019 + Math.floor(index / 12),
      month: (index % 12) + 1,
    }));
    expect(
      regionProgressSentence({
        layerId: "ndvi",
        months,
        values: months.map((month) => (month.year === 2024 ? 0.78 : null)),
      })
    ).toMatch(/Still reading the earlier years/);
  });

  it("names the change once the early and late years have readings", () => {
    const months = Array.from({ length: 108 }, (_, index) => ({
      year: 2016 + Math.floor(index / 12),
      month: (index % 12) + 1,
    }));
    expect(
      regionProgressSentence({
        layerId: "ndvi",
        months,
        values: months.map((month) =>
          month.year <= 2018 || month.year >= 2022 ? 0.78 : null
        ),
      })
    ).toMatch(/about as green in 2022 to 2024/);
  });

  it("drapes a first close-up day only when that day is mostly clear", () => {
    const day = {
      layer: SCENE_LAYERS[0],
      date: "2026-11-05",
      mask: new Uint8Array([1]),
      cover: 0.8,
      clear: 0.2,
    };
    expect(scenePartialFill(day)).toBeNull();
    expect(scenePartialFill({ ...day, clear: 0.6 })?.passes[0]?.date).toBe(
      "2026-11-05"
    );
    expect(studyMosaicMayCrop(true)).toBe(false);
    expect(
      studyMosaicFailureOnChip({
        queued: true,
        painted: false,
        aborted: false,
      })
    ).toBe(false);
  });

  it("does not reuse another area's close-up, and a failed last download clears loading", () => {
    const first = { south: 35.9, west: -114.9, north: 36.3, east: -114.4 };
    const second = { south: 36.0, west: -114.8, north: 36.2, east: -114.5 };
    expect(studyCloseUpKeepsPhoto(first, second)).toBe(false);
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
        pickRunning: true,
        paintedThisResolve: false,
      }).showFailure
    ).toBe(false);
    expect(
      studyCloseUpAfterEmptyPick({
        partialStarted: true,
        partialBusy: false,
        paintedThisResolve: false,
        partialFailed: true,
      })
    ).toBe("fail");
  });
});
