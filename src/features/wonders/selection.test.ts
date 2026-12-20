import { describe, expect, it } from "vitest";
import { filterWonders } from "./filter";
import {
  clearWonderSelection,
  closeWonderLayer,
  closedWonderLayer,
  nextWonder,
  openWonderLayer,
  selectWonder,
  selectedWonder,
  setWonderFilter,
  visibleWonders,
} from "./selection";

describe("wonders selection", () => {
  it("starts off, with no pins and no card", () => {
    const state = closedWonderLayer();
    expect(state.on).toBe(false);
    expect(visibleWonders(state)).toEqual([]);
    expect(selectedWonder(state)).toBeNull();
  });

  it("turns the layer on and opens the list", () => {
    const state = openWonderLayer(closedWonderLayer());
    expect(state.on).toBe(true);
    expect(state.listOpen).toBe(true);
    expect(visibleWonders(state).length).toBeGreaterThanOrEqual(40);
  });

  it("selects a place that is in the current filter", () => {
    const open = openWonderLayer(closedWonderLayer());
    const picked = selectWonder(open, "grand-canyon");
    expect(selectedWonder(picked)?.name).toBe("Grand Canyon");
    expect(selectWonder(picked, "not-a-place").selectedId).toBe("grand-canyon");
  });

  it("walks to the next wonder and wraps inside the filter", () => {
    let state = setWonderFilter(
      openWonderLayer(closedWonderLayer()),
      "ancient"
    );
    const ancient = filterWonders("ancient");
    state = selectWonder(state, ancient[0]!.id);
    for (let i = 0; i < ancient.length; i += 1) {
      state = nextWonder(state);
    }
    expect(state.selectedId).toBe(ancient[0]!.id);
    expect(selectedWonder(state)?.category).toBe("ancient");
  });

  it("drops a selection that the new filter hides", () => {
    let state = selectWonder(
      openWonderLayer(closedWonderLayer()),
      "grand-canyon"
    );
    state = setWonderFilter(state, "coast");
    expect(state.selectedId).toBeNull();
    expect(
      visibleWonders(state).every((place) => place.category === "coast")
    ).toBe(true);
  });

  it("closes the card, then the whole layer", () => {
    let state = selectWonder(openWonderLayer(closedWonderLayer()), "petra");
    state = clearWonderSelection(state);
    expect(state.on).toBe(true);
    expect(selectedWonder(state)).toBeNull();
    state = closeWonderLayer();
    expect(state.on).toBe(false);
    expect(visibleWonders(state)).toEqual([]);
  });
});
