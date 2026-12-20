import { describe, expect, it } from "vitest";
import {
  defaultCurrentsState,
  selectCurrent,
  selectedCurrent,
  setCurrentFilter,
  visibleCurrents,
} from "./state";

describe("currents filtering", () => {
  it("shows every current on All, and only one kind otherwise", () => {
    const all = visibleCurrents("all");
    const warm = visibleCurrents("warm");
    const cool = visibleCurrents("cool");
    expect(all.length).toBe(warm.length + cool.length);
    expect(warm.every((current) => current.kind === "warm")).toBe(true);
    expect(cool.every((current) => current.kind === "cool")).toBe(true);
    expect(warm.some((current) => current.id === "gulf-stream")).toBe(true);
    expect(cool.some((current) => current.id === "california")).toBe(true);
  });

  it("clears a selection the new filter hides", () => {
    const selected = selectCurrent(defaultCurrentsState(), "gulf-stream");
    expect(selectedCurrent(selected)?.name).toBe("Gulf Stream");
    const coolOnly = setCurrentFilter(selected, "cool");
    expect(coolOnly.selectedId).toBeNull();
    const stillWarm = setCurrentFilter(selected, "warm");
    expect(stillWarm.selectedId).toBe("gulf-stream");
  });
});

describe("currents selection", () => {
  it("opens a current and can switch the filter to match it", () => {
    const start = setCurrentFilter(defaultCurrentsState(), "warm");
    const next = selectCurrent(start, "humboldt");
    expect(next.filter).toBe("cool");
    expect(selectedCurrent(next)?.name).toBe("Humboldt Current");
  });

  it("ignores an unknown id", () => {
    const next = selectCurrent(defaultCurrentsState(), "not-a-current");
    expect(next.selectedId).toBeNull();
  });
});
