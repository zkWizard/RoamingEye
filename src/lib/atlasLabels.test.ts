import { describe, expect, it } from "vitest";
import { READABLE_LABEL_OPACITY } from "./atlasBorders";
import {
  countryDisplayName,
  globeDiskPx,
  labelClearsFrame,
  labelInsideDisk,
  longestRingCentroid,
  pickAtlasLabels,
  settleLabelOffCompare,
  shiftLabelOffMarks,
  type CompareBlock,
} from "./atlasLabels";

describe("atlas place names", () => {
  it("names the large countries and skips the rest", () => {
    expect(countryDisplayName("Canada")).toBe("Canada");
    expect(countryDisplayName("United States of America")).toBe(
      "United States"
    );
    expect(countryDisplayName("Papua New Guinea")).toBe("Papua New Guinea");
    expect(countryDisplayName("Japan")).toBe("Japan");
    expect(countryDisplayName("Fiji")).toBeNull();
    expect(countryDisplayName(12)).toBeNull();
  });

  it("sits the label on the longest ring, ignoring a closing repeat", () => {
    const anchor = longestRingCentroid([
      [
        [0, 0],
        [0, 1],
        [3, 1],
      ],
      [
        [-10, -10],
        [10, -10],
        [10, 10],
        [-10, 10],
        [-10, -10],
      ],
    ]);
    expect(anchor).toEqual({ lon: 0, lat: 0 });
  });

  it("keeps the name that faces the camera and drops a crowded neighbour", () => {
    const on = pickAtlasLabels(
      [
        { kind: "country", facing: 0.95, x: 100, y: 100 },
        { kind: "country", facing: 0.7, x: 120, y: 110 },
        { kind: "ocean", facing: 0.9, x: 400, y: 300 },
        { kind: "country", facing: 0.2, x: 200, y: 200 },
      ],
      { countryOpacity: 1, oceanOpacity: 0, limit: 5 }
    );
    expect(on).toEqual([true, false, false, false]);
  });

  it("drops a name that sits on the limb", () => {
    const on = pickAtlasLabels(
      [{ kind: "country", facing: 0.35, x: 40, y: 40 }],
      { countryOpacity: 1, oceanOpacity: 1 }
    );
    expect(on).toEqual([false]);
  });

  it("keeps a centred name and drops one that crosses the limb", () => {
    const disk = globeDiskPx({
      camLen: 2.7,
      fovRad: Math.PI / 4,
      height: 900,
      cx: 720,
      cy: 450,
    });
    expect(disk.radius).toBeGreaterThan(420);
    expect(disk.radius).toBeLessThan(445);
    expect(
      labelInsideDisk({ x: 720, y: 400, halfW: 50, halfH: 10 }, disk, 8)
    ).toBe(true);
    expect(
      labelInsideDisk({ x: 320, y: 350, halfW: 40, halfH: 10 }, disk, 8)
    ).toBe(false);
  });

  it("drops a name that runs under a panel or off the screen", () => {
    const viewport = { width: 1440, height: 900 };
    const panel = { left: 1090, top: 120, right: 1428, bottom: 700 };
    expect(
      labelClearsFrame({ x: 700, y: 400, halfW: 40, halfH: 10 }, viewport, [
        panel,
      ])
    ).toBe(true);
    expect(
      labelClearsFrame({ x: 1070, y: 400, halfW: 40, halfH: 10 }, viewport, [
        panel,
      ])
    ).toBe(false);
    expect(
      labelClearsFrame({ x: 30, y: 400, halfW: 40, halfH: 10 }, viewport, [])
    ).toBe(false);
  });

  it("hides oceans while their fade is shut", () => {
    const on = pickAtlasLabels([{ kind: "ocean", facing: 1, x: 10, y: 10 }], {
      countryOpacity: 1,
      oceanOpacity: 0,
    });
    expect(on).toEqual([false]);
  });

  it("lifts a label off the mark it covers", () => {
    const next = shiftLabelOffMarks({ x: 400, y: 360 }, { w: 70, h: 12 }, [
      { x: 400, y: 360, radius: 36 },
    ]);
    expect(next.y).toBeLessThan(360 - 36);
    expect(Math.abs(next.x - 400)).toBeLessThan(1);
    const again = shiftLabelOffMarks(next, { w: 70, h: 12 }, [
      { x: 400, y: 360, radius: 36 },
    ]);
    expect(again).toEqual(next);
  });

  it("leaves a label that already clears its mark", () => {
    const start = { x: 80, y: 90 };
    expect(
      shiftLabelOffMarks(start, { w: 20, h: 8 }, [
        { x: 400, y: 400, radius: 20 },
      ])
    ).toEqual(start);
  });

  it("drops a long name that overlaps even when the centres are far", () => {
    const on = pickAtlasLabels(
      [
        { kind: "country", facing: 0.9, x: 200, y: 200, halfW: 90, halfH: 12 },
        { kind: "country", facing: 0.8, x: 300, y: 200, halfW: 90, halfH: 12 },
      ],
      { countryOpacity: 1, oceanOpacity: 0 }
    );
    expect(on).toEqual([true, false]);
  });

  it("keeps two short names whose pills clear each other", () => {
    const on = pickAtlasLabels(
      [
        { kind: "country", facing: 0.9, x: 100, y: 100, halfW: 18, halfH: 10 },
        { kind: "country", facing: 0.8, x: 150, y: 100, halfW: 18, halfH: 10 },
      ],
      { countryOpacity: 1, oceanOpacity: 0 }
    );
    expect(on).toEqual([true, true]);
  });

  it("slides a name off the compare line and the date badges", () => {
    const seam: CompareBlock = {
      left: 717,
      top: 120,
      right: 723,
      bottom: 730,
      seam: true,
    };
    const thenBadge = { left: 520, top: 128, right: 690, bottom: 180 };
    const nowBadge = { left: 750, top: 128, right: 960, bottom: 180 };
    const half = { w: 70, h: 14 };
    const moved = settleLabelOffCompare({ x: 720, y: 155 }, half, {
      blocks: [seam, thenBadge, nowBadge],
      viewport: { width: 1440, height: 900 },
      disk: { cx: 620, cy: 430, radius: 380 },
    });
    expect(moved).not.toBeNull();
    if (!moved) return;
    const right = moved.x + half.w;
    const left = moved.x - half.w;
    const bottom = moved.y + half.h;
    const top = moved.y - half.h;
    expect(right < seam.left - 8 || left > seam.right + 8).toBe(true);
    expect(
      right < thenBadge.left - 8 ||
        left > thenBadge.right + 8 ||
        bottom < thenBadge.top - 8 ||
        top > thenBadge.bottom + 8
    ).toBe(true);
    expect(
      right < nowBadge.left - 8 ||
        left > nowBadge.right + 8 ||
        bottom < nowBadge.top - 8 ||
        top > nowBadge.bottom + 8
    ).toBe(true);
  });

  it("keeps a name that already clears the compare line", () => {
    const seam: CompareBlock = {
      left: 717,
      top: 120,
      right: 723,
      bottom: 730,
      seam: true,
    };
    const start = { x: 420, y: 360 };
    expect(
      settleLabelOffCompare(
        start,
        { w: 40, h: 12 },
        {
          blocks: [seam],
          viewport: { width: 1440, height: 900 },
        }
      )
    ).toEqual(start);
  });

  it("drops a covered name below the badge and stays on its own side", () => {
    const seam: CompareBlock = {
      left: 717,
      top: 120,
      right: 723,
      bottom: 730,
      seam: true,
    };
    const badge = { left: 500, top: 140, right: 680, bottom: 190 };
    const moved = settleLabelOffCompare(
      { x: 590, y: 165 },
      { w: 40, h: 12 },
      {
        blocks: [seam, badge],
        viewport: { width: 1440, height: 900 },
      }
    );
    expect(moved).not.toBeNull();
    if (!moved) return;
    expect(moved.x).toBeLessThan(seam.left);
    expect(moved.y).toBeGreaterThan(badge.bottom);
  });

  it("leaves a name off when neither side of the line fits on the globe", () => {
    const seam: CompareBlock = {
      left: 197,
      top: 40,
      right: 203,
      bottom: 800,
      seam: true,
    };
    expect(
      settleLabelOffCompare(
        { x: 200, y: 400 },
        { w: 80, h: 16 },
        {
          blocks: [seam],
          viewport: { width: 390, height: 844 },
          disk: { cx: 200, cy: 400, radius: 50 },
        }
      )
    ).toBeNull();
  });

  it("drops a name too faint to read and keeps a clear one", () => {
    const ocean = { kind: "ocean" as const, facing: 1, x: 220, y: 220 };
    const country = { kind: "country" as const, facing: 1, x: 220, y: 220 };
    expect(
      pickAtlasLabels([ocean], {
        countryOpacity: 1,
        oceanOpacity: READABLE_LABEL_OPACITY - 0.01,
      })
    ).toEqual([false]);
    expect(
      pickAtlasLabels([ocean], {
        countryOpacity: 1,
        oceanOpacity: READABLE_LABEL_OPACITY,
      })
    ).toEqual([true]);
    expect(
      pickAtlasLabels([country], {
        countryOpacity: 0.18,
        oceanOpacity: 1,
      })
    ).toEqual([false]);
  });
});
