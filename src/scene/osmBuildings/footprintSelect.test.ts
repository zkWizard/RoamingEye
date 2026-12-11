import { describe, expect, it } from "vitest";
import {
  fillBuildingBudget,
  footprintAcrossM,
  footprintAreaM2,
  footprintFromProps,
  parentCovered,
  shellsAndHoles,
  spreadByHeight,
  withoutCoveringDuplicates,
  type Shell,
} from "./footprintSelect";

describe("footprintFromProps", () => {
  it("reads Overture height, floors, and a roof", () => {
    const info = footprintFromProps({
      height: 18,
      num_floors: 6,
      roof_shape: "gabled",
      roof_height: 2.5,
      facade_color: "#aabbcc",
      id: "b1",
    });
    expect(info.height).toBe(18);
    expect(info.roofShape).toBe("gabled");
    expect(info.roofHeight).toBe(2.5);
    expect(info.colour).toBe("#aabbcc");
    expect(info.skip).toBe(false);
  });

  it("uses floors when there is no height", () => {
    expect(footprintFromProps({ num_floors: 5 }).height).toBeCloseTo(16, 0);
    expect(footprintFromProps({ num_floors: 5 }).known).toBe(true);
  });

  it("does not treat the 12 m stand-in as a measured height", () => {
    const info = footprintFromProps({});
    expect(info.height).toBe(12);
    expect(info.known).toBe(false);
    expect(footprintFromProps({ height: 12 }).known).toBe(true);
  });

  it("skips an underground part and a parent that has parts here", () => {
    expect(footprintFromProps({ is_underground: true }).skip).toBe(true);
    expect(parentCovered(true, "b1", new Set(["b1"]))).toBe(true);
    expect(parentCovered(true, "b2", new Set(["b1"]))).toBe(false);
    expect(parentCovered(false, "b1", new Set(["b1"]))).toBe(false);
  });
});

describe("shellsAndHoles", () => {
  it("keeps a clockwise outer ring and the courtyard inside it", () => {
    // North-up winding from a Mapbox tile: outer clockwise, hole the other way.
    const outer = [
      { lon: 0, lat: 0 },
      { lon: 0, lat: 0.001 },
      { lon: 0.001, lat: 0.001 },
      { lon: 0.001, lat: 0 },
    ];
    const hole = [
      { lon: 0.0003, lat: 0.0003 },
      { lon: 0.0007, lat: 0.0003 },
      { lon: 0.0007, lat: 0.0007 },
      { lon: 0.0003, lat: 0.0007 },
    ];
    const groups = shellsAndHoles([outer, hole]);
    expect(groups).toHaveLength(1);
    expect(groups[0].holes).toHaveLength(1);
    expect(footprintAreaM2(groups[0])).toBeGreaterThan(1000);
  });

  it("treats a second outline that is not inside as its own block", () => {
    const a = [
      { lon: 0, lat: 0 },
      { lon: 0, lat: 0.0004 },
      { lon: 0.0004, lat: 0.0004 },
      { lon: 0.0004, lat: 0 },
    ];
    const b = [
      { lon: 0.002, lat: 0 },
      { lon: 0.002, lat: 0.0004 },
      { lon: 0.0024, lat: 0.0004 },
      { lon: 0.0024, lat: 0 },
    ];
    expect(shellsAndHoles([a, b])).toHaveLength(2);
  });
});

describe("footprintAcrossM", () => {
  it("uses the shorter side of the box", () => {
    const shell = {
      outer: [
        { lon: 2.35, lat: 48.85 },
        { lon: 2.3502, lat: 48.85 },
        { lon: 2.3502, lat: 48.85005 },
        { lon: 2.35, lat: 48.85005 },
      ],
      holes: [] as { lon: number; lat: number }[][],
    };
    const across = footprintAcrossM(shell);
    expect(across).toBeGreaterThan(5);
    expect(across).toBeLessThan(7);
    expect(footprintAcrossM({ outer: [], holes: [] })).toBe(0);
  });

  it("treats a diagonal sliver as narrow", () => {
    const shell = {
      outer: [
        { lon: 2.35, lat: 48.85 },
        { lon: 2.35019, lat: 48.85013 },
        { lon: 2.35017, lat: 48.85014 },
        { lon: 2.34998, lat: 48.85001 },
      ],
      holes: [] as { lon: number; lat: number }[][],
    };
    expect(footprintAcrossM(shell)).toBeLessThan(8);
  });
});

describe("spreadByHeight", () => {
  it("takes one from each patch before a second from a full patch", () => {
    const items = [
      { cell: 0, height: 100 },
      { cell: 0, height: 90 },
      { cell: 1, height: 10 },
    ];
    const kept = spreadByHeight(
      items,
      2,
      (item) => item.cell,
      (item) => item.height,
      2
    );
    expect(kept.map((item) => item.height)).toEqual([100, 10]);
  });
});

function square(lon: number, lat: number, size: number): Shell {
  return {
    outer: [
      { lon, lat },
      { lon, lat: lat + size },
      { lon: lon + size, lat: lat + size },
      { lon: lon + size, lat },
    ],
    holes: [],
  };
}

describe("withoutCoveringDuplicates", () => {
  it("drops an unmeasured footprint that covers a measured tower", () => {
    const tower = square(0, 0, 0.0004);
    const carpet = square(-0.0002, -0.0002, 0.0012);
    const neighbour = square(0.003, 0, 0.0004);
    const kept = withoutCoveringDuplicates([
      { id: "tower", shell: tower, known: true },
      { id: "carpet", shell: carpet, known: false },
      { id: "neighbour", shell: neighbour, known: false },
    ]);
    expect(kept.map((item) => item.id)).toEqual(["tower", "neighbour"]);
  });

  it("drops an unmeasured copy sitting inside a measured footprint", () => {
    const block = square(0, 0, 0.001);
    const copy = square(0.0002, 0.0002, 0.0003);
    const kept = withoutCoveringDuplicates([
      { id: "block", shell: block, known: true },
      { id: "copy", shell: copy, known: false },
    ]);
    expect(kept.map((item) => item.id)).toEqual(["block"]);
  });
});

describe("fillBuildingBudget", () => {
  it("keeps measured towers before implied blocks", () => {
    const known = [
      { cell: 0, height: 140, id: "tower" },
      { cell: 1, height: 20, id: "row" },
    ];
    const implied = [
      { cell: 0, height: 18, id: "guess-a" },
      { cell: 1, height: 18, id: "guess-b" },
      { cell: 0, height: 16, id: "guess-c" },
    ];
    const kept = fillBuildingBudget(
      known,
      implied,
      3,
      2,
      (item) => item.cell,
      (item) => item.height,
      2
    );
    expect(kept.map((item) => item.id)).toEqual(["tower", "row", "guess-a"]);
  });
});
