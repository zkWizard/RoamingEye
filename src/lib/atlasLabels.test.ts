import { describe, expect, it } from "vitest";
import { READABLE_LABEL_OPACITY } from "./atlasBorders";
import {
  countryDisplayName,
  globeDiskPx,
  labelClearsFrame,
  labelInsideDisk,
  longestRingCentroid,
  pickAtlasLabels,
  shiftLabelOffMarks,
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
