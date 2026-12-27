import { describe, expect, it } from "vitest";
import {
  YEAR_LABEL_GAP_PX,
  YEAR_LABEL_WIDTH_PX,
  labeledTimelineYears,
  yearsOnTimeline,
} from "./timelineYearLabels";

function landCoverYears(): number[] {
  const years: number[] = [];
  for (let year = 2001; year <= 2024; year += 1) years.push(year);
  return years;
}

function minGap(years: readonly number[], trackWidth: number): number {
  const first = years[0]!;
  const last = years[years.length - 1]!;
  const span = Math.max(1, last - first);
  let tightest = Infinity;
  for (let i = 1; i < years.length; i += 1) {
    const prev = ((years[i - 1]! - first) / span) * trackWidth;
    const next = ((years[i]! - first) / span) * trackWidth;
    tightest = Math.min(tightest, next - prev - YEAR_LABEL_WIDTH_PX);
  }
  return tightest;
}

describe("yearsOnTimeline", () => {
  it("keeps one entry per year on a yearly record", () => {
    const months = landCoverYears().map((year) => ({ year, month: 1 }));
    expect(yearsOnTimeline(months)).toEqual(landCoverYears());
  });

  it("collapses a monthly record to one year each", () => {
    const months: { year: number; month: number }[] = [
      { year: 2000, month: 3 },
      { year: 2000, month: 4 },
      { year: 2001, month: 1 },
    ];
    expect(yearsOnTimeline(months)).toEqual([2000, 2001]);
  });
});

describe("labeledTimelineYears", () => {
  it("keeps every year when the track is wide enough", () => {
    const years = [2012, 2016];
    expect(labeledTimelineYears(years, 368)).toEqual(years);
  });

  it("thins Land cover 2001 to 2024 on a dock-width track", () => {
    const labeled = labeledTimelineYears(landCoverYears(), 368);
    expect(labeled[0]).toBe(2001);
    expect(labeled[labeled.length - 1]).toBe(2024);
    expect(labeled.length).toBeLessThan(landCoverYears().length);
    expect(labeled.length).toBeGreaterThan(2);
    expect(minGap(labeled, 368)).toBeGreaterThanOrEqual(YEAR_LABEL_GAP_PX);
  });

  it("thins further on a phone track and still keeps the ends", () => {
    const labeled = labeledTimelineYears(landCoverYears(), 336);
    expect(labeled[0]).toBe(2001);
    expect(labeled.at(-1)).toBe(2024);
    expect(minGap(labeled, 336)).toBeGreaterThanOrEqual(YEAR_LABEL_GAP_PX);
  });

  it("uses a five year stride when that is the densest clean fit", () => {
    const labeled = labeledTimelineYears(landCoverYears(), 368);
    expect(labeled).toEqual([2001, 2005, 2010, 2015, 2020, 2024]);
  });

  it("still labels a short monthly span without crowding", () => {
    const years: number[] = [];
    for (let year = 2000; year <= 2026; year += 1) years.push(year);
    const labeled = labeledTimelineYears(years, 823);
    expect(labeled[0]).toBe(2000);
    expect(labeled.at(-1)).toBe(2026);
    expect(minGap(labeled, 823)).toBeGreaterThanOrEqual(YEAR_LABEL_GAP_PX);
  });
});
