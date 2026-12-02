import { describe, expect, it } from "vitest";
import { keepVisibleLabels, type LabelViewport } from "./collide";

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
});
