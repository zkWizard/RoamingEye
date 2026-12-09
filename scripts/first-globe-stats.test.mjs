import { describe, expect, it } from "vitest";
import {
  CPU_THROTTLE,
  PHONE_VIEW,
  RUNS_DEFAULT,
  formatCurtain,
  isGibsRequest,
  median,
  networkConditions,
  parseCpuRate,
  parseRunCount,
} from "./first-globe-stats.mjs";

describe("phone first-globe stats", () => {
  it("uses a 390 by 844 phone, a 4x CPU, and an odd run count", () => {
    expect(PHONE_VIEW).toEqual({ width: 390, height: 844 });
    expect(CPU_THROTTLE).toBe(4);
    expect(RUNS_DEFAULT).toBe(7);
    expect(parseRunCount(undefined)).toBe(7);
    expect(parseCpuRate(undefined)).toBe(4);
  });

  it("picks the middle sample, so one fast load cannot set the score", () => {
    // The two scorecard loads were 0.8s and 2.7s, and a repeat of the
    // earlier asset was 2.5s. The median of those three is the slow pair.
    expect(median([0.8, 2.7, 2.5])).toBe(2.5);
    expect(median([5, 1, 4, 2, 3])).toBe(3);
  });

  it("averages the two middle samples when the count is even", () => {
    expect(median([1, 2, 3, 4])).toBe(2.5);
  });

  it("formats the scorecard's one decimal second", () => {
    expect(formatCurtain(840)).toBe("0.8s");
    expect(formatCurtain(2700)).toBe("2.7s");
    expect(formatCurtain(1640)).toBe("1.6s");
    expect(formatCurtain(median([1510, 1640, 1720]))).toBe("1.6s");
  });

  it("keeps the run count inside 5 to 10", () => {
    expect(parseRunCount("5")).toBe(5);
    expect(parseRunCount("10")).toBe(10);
    expect(() => parseRunCount("4")).toThrow(/5 to 10/);
    expect(() => parseRunCount("11")).toThrow(/5 to 10/);
    expect(() => parseRunCount("7.5")).toThrow(/5 to 10/);
  });

  it("counts a GIBS host, and ignores the name when it is only in the URL", () => {
    expect(
      isGibsRequest(
        "https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?REQUEST=GetMap"
      )
    ).toBe(true);
    expect(
      isGibsRequest(
        "https://gibs-a.earthdata.nasa.gov/wmts/epsg3857/best/layer.png"
      )
    ).toBe(true);
    expect(
      isGibsRequest("https://evil.example/?q=gibs.earthdata.nasa.gov")
    ).toBe(false);
    expect(
      isGibsRequest("https://gibs.earthdata.nasa.gov.evil.example/wms.cgi")
    ).toBe(false);
    expect(isGibsRequest("not a url")).toBe(false);
  });

  it("matches the documented Fast 4G profile, and can turn it off", () => {
    expect(networkConditions(undefined)).toEqual({
      offline: false,
      latency: 165,
      downloadThroughput: 1024 * 1024,
      uploadThroughput: Math.round(0.17 * 1024 * 1024),
      connectionType: "cellular4g",
    });
    expect(networkConditions("off")).toBeNull();
    expect(() => networkConditions("3g")).toThrow(/fast4g or off/);
  });
});
