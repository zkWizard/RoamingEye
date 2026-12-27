import { describe, expect, it } from "vitest";
import { PROBE_SCALES } from "./probe";
import {
  CHART_PLACE_LABELS,
  CHART_READING_LABELS,
  CHECKING_PAST_YEARS,
  chartAxisTicks,
  historyProgressText,
  chartHoverText,
  drawBannerText,
  HISTORY_LOAD_FAILED,
  historySummaryLine,
  MEASUREMENT_DETAILS_LABEL,
  pointChartSubtitle,
  regionChartSubtitle,
} from "./chartPlain";

describe("history chart words", () => {
  it("names the place and the reading in plain words", () => {
    expect(CHART_PLACE_LABELS.point).toBe("This spot");
    expect(CHART_PLACE_LABELS.area).toBe("Surrounding area");
    expect(CHART_READING_LABELS.values).toBe("Actual level");
    expect(CHART_READING_LABELS.anomaly).toBe("Compared to usual");
    expect(CHECKING_PAST_YEARS).toBe("Checking past years…");
    expect(HISTORY_LOAD_FAILED).toMatch(/history/i);
  });

  it("names the year the line has reached, and keeps going after a gap", () => {
    const months = [
      { year: 2013, month: 1 },
      { year: 2014, month: 1 },
      { year: 2014, month: 2 },
      { year: 2025, month: 12 },
      { year: 2026, month: 1 },
      { year: 2026, month: 7 },
    ];
    expect(
      historyProgressText(
        months,
        months.map(() => false)
      )
    ).toBe("Checking past years…");
    const stuck = [true, false, false, false, false, false];
    expect(historyProgressText(months, stuck)).toBe(
      "Checking past years, up to 2013. Later years are still loading."
    );
    const newestOpen = [false, false, false, false, true, false];
    expect(historyProgressText(months, newestOpen)).toBe(
      "Checking past years, 2026. Earlier years are still loading."
    );
    const throughLatest = [false, true, true, false, true, true];
    expect(historyProgressText(months, throughLatest)).toBe(
      "Checking past years, through 2026. Still checking 2025."
    );
    expect(historyProgressText(months, throughLatest)).not.toMatch(/2014/);
    const gapBehind = [false, true, true, true, true, true];
    expect(historyProgressText(months, gapBehind)).toBe(
      "Checking past years, through 2026. Still checking 2013."
    );
    const done = months.map(() => true);
    expect(historyProgressText(months, done)).toBe(
      "Checking past years, through 2026."
    );
  });

  it("turns a tight greenery range into percents, not a raw index", () => {
    const ticks = chartAxisTicks({
      values: [0.659, 0.789, 0.922],
      scale: PROBE_SCALES.ndvi,
      layerId: "ndvi",
      view: "values",
    });
    expect(ticks).toEqual(["66%", "79%", "92%"]);
    expect(ticks.join(" ")).not.toMatch(/0\.9/);
  });

  it("uses the colour words when the greenery range spans the scale", () => {
    expect(
      chartAxisTicks({
        values: [0, 0.5, 1],
        scale: PROBE_SCALES.ndvi,
        layerId: "ndvi",
        view: "values",
      })
    ).toEqual(["Barren", "Some plants", "Lush green"]);
  });

  it("shows land temperature in degrees, and usual in the middle", () => {
    expect(
      chartAxisTicks({
        values: [273.15, 293.15, 313.15],
        scale: PROBE_SCALES.lst,
        layerId: "lst",
        view: "values",
      })
    ).toEqual(["0 °C", "20 °C", "40 °C"]);

    expect(
      chartAxisTicks({
        values: [-1.2, 0, 1.2],
        scale: PROBE_SCALES.lst,
        layerId: "lst",
        view: "anomaly",
      })
    ).toEqual(["-1.2 °C", "usual", "+1.2 °C"]);
  });

  it("says how a month compares, in a sentence", () => {
    expect(
      chartHoverText({
        month: { year: 2024, month: 6 },
        gradient: 0.92,
        scale: PROBE_SCALES.ndvi,
        layerId: "ndvi",
        view: "values",
      })
    ).toBe("Jun 2024: Lush green, 92%");

    expect(
      chartHoverText({
        month: { year: 2020, month: 11 },
        gradient: 0.04,
        scale: PROBE_SCALES.ndvi,
        layerId: "ndvi",
        view: "anomaly",
      })
    ).toBe("Nov 2020: 4% greener than usual");

    expect(
      chartHoverText({
        month: { year: 2019, month: 1 },
        gradient: null,
        scale: PROBE_SCALES.ndvi,
        layerId: "ndvi",
        view: "values",
      })
    ).toBe("Jan 2019: no reading");
  });

  it("tells a visitor how to draw on a laptop and on a phone", () => {
    expect(drawBannerText("ready", false)).toMatch(/Drag on the globe/);
    expect(drawBannerText("ready", false)).toMatch(/pick a sample/);
    expect(drawBannerText("ready", false)).toMatch(/Enter/);
    expect(drawBannerText("ready", true)).toMatch(/finger/);
    expect(drawBannerText("ready", true)).toMatch(/pick a sample/);
    expect(drawBannerText("ready", true)).not.toMatch(/Enter/);
    expect(drawBannerText("corner", false)).toMatch(/First corner/);
    expect(drawBannerText("too-small", true)).toMatch(/Drag a bigger box/);
    expect(drawBannerText("too-small", false)).toMatch(/Drag a bigger box/);
    expect(drawBannerText("too-small", false)).not.toMatch(/press Enter/);
    expect(drawBannerText("too-small", false, true)).toMatch(/press Enter/);
    expect(pointChartSubtitle("1°S, 60°W", false)).toBe("1°S, 60°W");
    expect(pointChartSubtitle("1°S, 60°W", true)).toBe(
      "Surrounding area near 1°S, 60°W"
    );
    expect(regionChartSubtitle("5°S, 70°W", "0°S, 64°W")).toBe(
      "The area you drew, from 5°S, 70°W to 0°S, 64°W"
    );
  });

  it("summarizes a finished chart in the same percents as the axis", () => {
    const months = [
      { year: 2000, month: 2 },
      { year: 2012, month: 6 },
      { year: 2026, month: 9 },
    ];
    const line = historySummaryLine({
      months,
      gradients: [0.66, 0.81, 0.87],
      scale: PROBE_SCALES.ndvi,
      layerId: "ndvi",
      view: "values",
    });
    expect(line).toBe(
      "3 months (2000 to 2026) · Low 66%, average 78%, high 87%"
    );
    expect(line).not.toMatch(/NDVI|colormap|trend|GIBS|p =|±/);
    expect(MEASUREMENT_DETAILS_LABEL).toBe("How this is measured");
  });

  it("says when a month has no reading, and when NASA never released one", () => {
    const line = historySummaryLine({
      months: [
        { year: 2000, month: 2 },
        { year: 2012, month: 6 },
        { year: 2026, month: 9 },
      ],
      gradients: [0.66, null, 0.87],
      scale: PROBE_SCALES.ndvi,
      layerId: "ndvi",
      view: "values",
      missingFromNasa: [{ year: 2025, month: 4 }],
    });
    expect(line).toBe(
      "2 of 3 months (2000 to 2026) · Low 66%, average 77%, high 87%. NASA did not release Apr 2025."
    );

    const many = historySummaryLine({
      months: [{ year: 2020, month: 1 }],
      gradients: [0.5],
      scale: PROBE_SCALES.ndvi,
      layerId: "ndvi",
      view: "values",
      missingFromNasa: [
        { year: 2020, month: 2 },
        { year: 2020, month: 3 },
        { year: 2020, month: 4 },
        { year: 2020, month: 5 },
      ],
    });
    expect(many).toContain("NASA did not release 4 months in this span.");
  });

  it("uses degrees for temperature and plain words for a flat comparison", () => {
    const kelvin = [273.15, 293.15, 313.15];
    const gradients = kelvin.map((value) => (value - 200) / 150);
    expect(
      historySummaryLine({
        months: [
          { year: 2010, month: 1 },
          { year: 2011, month: 1 },
          { year: 2012, month: 1 },
        ],
        gradients,
        scale: PROBE_SCALES.lst,
        layerId: "lst",
        view: "values",
      })
    ).toBe("3 months (2010 to 2012) · Low 0 °C, average 20 °C, high 40 °C");

    expect(
      historySummaryLine({
        months: [
          { year: 2020, month: 1 },
          { year: 2021, month: 1 },
        ],
        gradients: [0.5, 0.5],
        scale: PROBE_SCALES.ndvi,
        layerId: "ndvi",
        view: "anomaly",
      })
    ).toBe("2 months (2020 to 2021) · About the same as usual");
  });

  it("keeps em dashes out of the sentences", () => {
    const blob = [
      ...Object.values(CHART_PLACE_LABELS),
      ...Object.values(CHART_READING_LABELS),
      CHECKING_PAST_YEARS,
      historyProgressText([{ year: 2014 }, { year: 2026 }], [true, false]),
      historyProgressText([{ year: 2026 }, { year: 2026 }], [true, true]),
      HISTORY_LOAD_FAILED,
      drawBannerText("ready", false),
      drawBannerText("ready", true),
      drawBannerText("corner", false),
      drawBannerText("too-small", true),
      drawBannerText("too-small", false),
      drawBannerText("too-small", false, true),
      regionChartSubtitle("a", "b"),
      MEASUREMENT_DETAILS_LABEL,
      historySummaryLine({
        months: [
          { year: 2000, month: 2 },
          { year: 2026, month: 9 },
        ],
        gradients: [0.66, 0.87],
        scale: PROBE_SCALES.ndvi,
        layerId: "ndvi",
        view: "values",
        missingFromNasa: [{ year: 2025, month: 4 }],
      }),
      ...chartAxisTicks({
        values: [0.659, 0.789, 0.922],
        scale: PROBE_SCALES.ndvi,
        layerId: "ndvi",
        view: "values",
      }),
    ].join("\n");
    expect(blob).not.toMatch(/\u2014/);
  });
});
