import { describe, expect, it } from "vitest";
import { isSearchDismissKey, nextOptionIndex } from "./keyboard";

describe("nextOptionIndex", () => {
  it("moves down from no highlight onto the first row", () => {
    expect(nextOptionIndex(-1, 4, "ArrowDown")).toBe(0);
  });

  it("moves up from no highlight onto the last row", () => {
    expect(nextOptionIndex(-1, 4, "ArrowUp")).toBe(3);
  });

  it("wraps from the last row back to the first", () => {
    expect(nextOptionIndex(3, 4, "ArrowDown")).toBe(0);
  });

  it("wraps from the first row back to the last", () => {
    expect(nextOptionIndex(0, 4, "ArrowUp")).toBe(3);
  });

  it("jumps with Home and End", () => {
    expect(nextOptionIndex(2, 5, "Home")).toBe(0);
    expect(nextOptionIndex(2, 5, "End")).toBe(4);
  });

  it("ignores keys that are not list moves", () => {
    expect(nextOptionIndex(0, 3, "Enter")).toBeNull();
    expect(nextOptionIndex(0, 0, "ArrowDown")).toBeNull();
  });
});

describe("isSearchDismissKey", () => {
  it("treats Escape as the close key", () => {
    expect(isSearchDismissKey("Escape")).toBe(true);
    expect(isSearchDismissKey("Enter")).toBe(false);
  });
});
