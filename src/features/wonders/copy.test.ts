import { describe, expect, it } from "vitest";
import { WONDER_CATEGORY_LABEL, WONDER_FILTERS, WONDERS_COPY } from "./copy";

describe("wonders copy", () => {
  it("stays in everyday words, with no long dash", () => {
    const lines = [
      ...Object.values(WONDERS_COPY),
      ...WONDER_FILTERS.map((filter) => filter.label),
      ...Object.values(WONDER_CATEGORY_LABEL),
    ];
    for (const line of lines) {
      expect(line.includes("\u2014"), line).toBe(false);
      expect(line.toLowerCase().includes("unesco"), line).toBe(false);
    }
    expect(WONDERS_COPY.next).toBe("Next wonder");
    expect(WONDERS_COPY.share).toBe("Share this spot");
    expect(WONDERS_COPY.overTime).toBe("See it over time");
    expect(WONDERS_COPY.close).toBe("Close");
    expect(WONDERS_COPY.bestMonths).toBe("Best months to visit");
  });
});
