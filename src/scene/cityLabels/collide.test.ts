import { describe, expect, it } from "vitest";
import {
  boxesFromRects,
  keepVisibleLabels,
  phoneControlBox,
  type LabelViewport,
} from "./collide";

const view: LabelViewport = {
  width: 1000,
  height: 800,
  padLeft: 10,
  padRight: 10,
  padTop: 10,
  padBottom: 10,
};

describe("keepVisibleLabels", () => {
  it("keeps the earlier box when two overlap", () => {
    const ids = keepVisibleLabels(
      [
        { id: "bay", x: 200, y: 200, w: 80, h: 20 },
        { id: "road", x: 220, y: 206, w: 70, h: 18 },
        { id: "park", x: 500, y: 200, w: 60, h: 18 },
      ],
      view,
      6,
      10
    );
    expect(ids).toEqual(["bay", "park"]);
  });

  it("drops labels that sit under the chrome or past the limit", () => {
    const ids = keepVisibleLabels(
      [
        { id: "off", x: 4, y: 400, w: 40, h: 16 },
        { id: "a", x: 100, y: 100, w: 40, h: 16 },
        { id: "b", x: 200, y: 100, w: 40, h: 16 },
        { id: "c", x: 300, y: 100, w: 40, h: 16 },
      ],
      view,
      4,
      2
    );
    expect(ids).toEqual(["a", "b"]);
  });

  it("keeps a phone label off the 3D controls", () => {
    const dock = phoneControlBox(390, 844);
    const ids = keepVisibleLabels(
      [
        { id: "midtown", x: dock.x, y: dock.y, w: 90, h: 18 },
        { id: "manhattan", x: 140, y: 420, w: 90, h: 18 },
      ],
      {
        width: 390,
        height: 844,
        padLeft: 16,
        padRight: 12,
        padTop: 132,
        padBottom: 176,
      },
      10,
      8,
      [dock]
    );
    expect(ids).toEqual(["manhattan"]);
    expect(dock.x + dock.w / 2).toBeGreaterThan(360);
    expect(dock.y).toBeGreaterThan(560);
    expect(dock.y).toBeLessThan(640);
  });

  it("drops a label that sits on the Near here card", () => {
    const card = boxesFromRects([
      { id: ".near-here", left: 16, top: 76, width: 288, height: 220 },
    ])[0];
    const ids = keepVisibleLabels(
      [
        { id: "clipped", x: 90, y: 160, w: 110, h: 18 },
        { id: "open", x: 520, y: 400, w: 80, h: 18 },
      ],
      view,
      8,
      6,
      [card]
    );
    expect(ids).toEqual(["open"]);
  });

  it("drops a label that sits on a measured card", () => {
    const card = boxesFromRects([
      { id: "near", left: 16, top: 80, width: 280, height: 160 },
    ])[0];
    const ids = keepVisibleLabels(
      [
        { id: "covered", x: card.x, y: card.y, w: 90, h: 20 },
        { id: "open", x: 700, y: 400, w: 80, h: 20 },
      ],
      view,
      8,
      6,
      [card]
    );
    expect(ids).toEqual(["open"]);
    expect(card.w).toBeGreaterThan(280);
  });
});
