import { describe, expect, it } from "vitest";
import {
  nextYearHint,
  yearCountFromSlider,
  yearHintShouldShow,
} from "./yearHint";

const open = {
  retired: false,
  singleDay: false,
  sliderUsable: true,
  yearCount: 26,
};

describe("yearHintShouldShow", () => {
  it("shows on a multi-year slider the visitor can move", () => {
    expect(yearHintShouldShow(open)).toBe(true);
  });

  it("stays off a single day, including Today's Earth", () => {
    expect(yearHintShouldShow({ ...open, singleDay: true })).toBe(false);
  });

  it("stays off when the bar is missing or cannot be used", () => {
    expect(yearHintShouldShow({ ...open, sliderUsable: false })).toBe(false);
    expect(yearHintShouldShow({ ...open, yearCount: 1 })).toBe(false);
    expect(yearHintShouldShow({ ...open, yearCount: 0 })).toBe(false);
  });

  it("stays off after the visitor has moved the bar", () => {
    expect(yearHintShouldShow({ ...open, retired: true })).toBe(false);
  });
});

describe("yearCountFromSlider", () => {
  it("counts years, months, and a long run of days", () => {
    expect(yearCountFromSlider("Year", 25)).toBe(26);
    expect(yearCountFromSlider("Month", 311)).toBe(26);
    expect(yearCountFromSlider("Month", 11)).toBe(1);
    expect(yearCountFromSlider("Day", 4000)).toBe(2);
    expect(yearCountFromSlider("Day", 30)).toBe(1);
    expect(yearCountFromSlider("", 10)).toBe(0);
  });
});

describe("nextYearHint", () => {
  it("hides a visible sentence when the bar is gone, and brings it back", () => {
    const held = nextYearHint({
      retired: false,
      shouldShow: false,
      hidden: false,
      held: false,
    });
    expect(held).toEqual({ hidden: true, held: true });
    expect(
      nextYearHint({
        retired: false,
        shouldShow: true,
        hidden: true,
        held: true,
      })
    ).toEqual({ hidden: false, held: false });
  });

  it("does not revive a sentence another control already dismissed", () => {
    expect(
      nextYearHint({
        retired: false,
        shouldShow: true,
        hidden: true,
        held: false,
      })
    ).toEqual({ hidden: true, held: false });
  });

  it("retires the sentence for good", () => {
    expect(
      nextYearHint({
        retired: true,
        shouldShow: true,
        hidden: false,
        held: true,
      })
    ).toEqual({ hidden: true, held: false });
  });
});
