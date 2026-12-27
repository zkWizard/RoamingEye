import { describe, expect, it } from "vitest";
import { countryFactLines } from "./facts";
import { findCountry } from "./lookup";

const NOON_UTC = new Date("2026-12-20T12:00:00Z");

describe("plain country facts", () => {
  it("names Japan in everyday sentences", () => {
    const japan = findCountry("Japan");
    expect(japan).not.toBeNull();
    const lines = countryFactLines(japan!, NOON_UTC, {
      largestCity: "Tokyo",
      largestPop: 35_676_000,
    });
    expect(lines[0]).toContain("sushi");
    expect(lines.some((line) => line.includes("124 million"))).toBe(true);
    expect(lines.some((line) => line.includes("Tokyo"))).toBe(true);
    expect(lines.some((line) => line.includes("9:00 pm"))).toBe(true);
    expect(lines.some((line) => line.includes("yen"))).toBe(true);
    expect(lines.join(" ").includes("\u2014")).toBe(false);
  });

  it("says when the largest city is not the capital", () => {
    const nigeria = findCountry("Nigeria");
    expect(nigeria).not.toBeNull();
    const lines = countryFactLines(nigeria!, NOON_UTC, {
      largestCity: "Lagos",
      largestPop: 9_466_000,
    });
    expect(lines.some((line) => line.includes("Abuja"))).toBe(true);
    expect(
      lines.some((line) => line.includes("Lagos is the largest city"))
    ).toBe(true);
  });
});
