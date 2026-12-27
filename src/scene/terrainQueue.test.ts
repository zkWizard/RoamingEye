import { describe, expect, it } from "vitest";
import {
  cityParseJobs,
  holdCoarseParent,
  keepCityPhotoStream,
  offscreenSiblingBlocksRefine,
  queueNeedsPump,
  shouldStreamTiles,
  showLoadedCityTile,
  zoomCacheLimits,
} from "./terrainQueue";

describe("queueNeedsPump", () => {
  it("starts a queue that has work waiting and nothing in flight", () => {
    expect(queueNeedsPump({ waiting: 12, running: 0 })).toBe(true);
  });

  it("leaves a queue that is already running so the cap still holds", () => {
    expect(queueNeedsPump({ waiting: 40, running: 4 })).toBe(false);
  });

  it("leaves an empty queue alone", () => {
    expect(queueNeedsPump({ waiting: 0, running: 0 })).toBe(false);
  });
});

describe("cityParseJobs", () => {
  it("keeps the orbit parse queue small", () => {
    expect(cityParseJobs({ close: false, street: false, phone: false })).toBe(
      2
    );
  });

  it("lets a city landing parse more tiles at once than orbit", () => {
    expect(
      cityParseJobs({ close: true, street: false, phone: false })
    ).toBeGreaterThan(4);
    expect(
      cityParseJobs({ close: true, street: true, phone: false })
    ).toBeGreaterThan(
      cityParseJobs({ close: true, street: false, phone: false })
    );
  });

  it("keeps a phone city queue smaller than a laptop queue", () => {
    expect(
      cityParseJobs({ close: true, street: true, phone: true })
    ).toBeLessThan(cityParseJobs({ close: true, street: true, phone: false }));
  });
});

describe("shouldStreamTiles", () => {
  it("keeps refining while the camera holds still", () => {
    expect(
      shouldStreamTiles({ frameMove: 0, sinceLastMs: 0, nearTarget: false })
    ).toBe(true);
  });

  it("does not ask for a new zoom on every frame of a flight", () => {
    expect(
      shouldStreamTiles({ frameMove: 0.02, sinceLastMs: 16, nearTarget: false })
    ).toBe(false);
  });

  it("does not empty the tile cache on the frame a zoom out starts", () => {
    const held = zoomCacheLimits({ holding: true, itemCount: 240 });
    const normal = zoomCacheLimits({ holding: false, itemCount: 240 });
    expect(held.maxSize).toBe(240);
    expect(held.unloadPercent).toBeLessThan(normal.unloadPercent);
    expect(held.maxBytes).toBe(Number.POSITIVE_INFINITY);
    expect(normal.maxSize).toBe(8000);
  });

  it("does not refine while a zoom is still gliding", () => {
    expect(
      shouldStreamTiles({
        frameMove: 0,
        sinceLastMs: 1000,
        nearTarget: true,
        gliding: true,
      })
    ).toBe(false);
  });

  it("refines just before the landing, and not while the camera is still crossing", () => {
    expect(
      shouldStreamTiles({ frameMove: 0.02, sinceLastMs: 120, nearTarget: true })
    ).toBe(true);
    expect(
      shouldStreamTiles({
        frameMove: 0.05,
        sinceLastMs: 650,
        nearTarget: false,
      })
    ).toBe(false);
  });
});

describe("keepCityPhotoStream", () => {
  it("keeps city photo downloads going while a place sample runs", () => {
    expect(
      keepCityPhotoStream({ sampling: true, closePhotoWanted: true })
    ).toBe(true);
    expect(
      keepCityPhotoStream({ sampling: true, closePhotoWanted: false })
    ).toBe(false);
    expect(
      keepCityPhotoStream({ sampling: false, closePhotoWanted: false })
    ).toBe(true);
  });
});

describe("holdCoarseParent", () => {
  it("lets a city view replace the coarse tile before every sibling parses", () => {
    expect(holdCoarseParent(12)).toBe(false);
    expect(holdCoarseParent(80)).toBe(false);
  });

  it("keeps the parent on orbit so a refine does not open a hole", () => {
    expect(holdCoarseParent(2500)).toBe(true);
    expect(holdCoarseParent(400)).toBe(true);
  });
});

describe("offscreenSiblingBlocksRefine", () => {
  it("lets a city show the tile in view while an off-screen sibling parses", () => {
    expect(offscreenSiblingBlocksRefine(true, false)).toBe(false);
    expect(offscreenSiblingBlocksRefine(true, true)).toBe(true);
  });

  it("still waits for off-screen siblings from orbit", () => {
    expect(offscreenSiblingBlocksRefine(false, false)).toBe(true);
    expect(offscreenSiblingBlocksRefine(false, true)).toBe(true);
  });
});

describe("showLoadedCityTile", () => {
  it("draws the loaded street tile while an off-screen sibling is still parsing", () => {
    expect(
      showLoadedCityTile({
        city: true,
        inViewLoaded: true,
        offscreenStillParsing: true,
      })
    ).toBe(true);
  });

  it("keeps the coarse parent until the tile in view has loaded", () => {
    expect(
      showLoadedCityTile({
        city: true,
        inViewLoaded: false,
        offscreenStillParsing: true,
      })
    ).toBe(false);
  });

  it("waits for the whole level from orbit", () => {
    expect(
      showLoadedCityTile({
        city: false,
        inViewLoaded: true,
        offscreenStillParsing: true,
      })
    ).toBe(false);
    expect(
      showLoadedCityTile({
        city: false,
        inViewLoaded: true,
        offscreenStillParsing: false,
      })
    ).toBe(true);
  });
});
