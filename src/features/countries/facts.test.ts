import { describe, expect, it } from "vitest";
import { countryFactLines } from "./facts";
import { findCountry } from "./lookup";

const NOON_UTC = new Date("2026-12-20T12:00:00Z");

describe("plain country facts", () => {
  it("names Japan in everyday sentences", () => {
    const japan = findCountry("Japan");
    expect(japan).not.toBeNull();
    const lines = countryFactLines(japan!, NOON_UTC);
    expect(lines[0]).toContain("sushi");
    expect(lines.some((line) => line.includes("124 million"))).toBe(true);
    expect(lines.some((line) => line.includes("Tokyo"))).toBe(true);
    expect(lines.some((line) => line.includes("9:00 pm"))).toBe(true);
    expect(lines.some((line) => line.includes("Money: yen."))).toBe(true);
    expect(lines.join(" ").includes("\u2014")).toBe(false);
    expect(lines.join(" ")).not.toContain("largest city");
  });

  it("does not guess a largest city from the sparse place list", () => {
    for (const name of [
      "Netherlands",
      "Switzerland",
      "Ecuador",
      "Bolivia",
      "Denmark",
      "Vietnam",
      "Pakistan",
      "Sri Lanka",
    ]) {
      const country = findCountry(name);
      expect(country).not.toBeNull();
      const text = countryFactLines(country!, NOON_UTC).join(" ");
      expect(text).not.toContain("largest city");
      expect(text).not.toContain("The Hague");
      expect(text).not.toContain("Geneva");
      expect(text).not.toContain("København");
    }
  });

  it("writes Panama money in a plain phrase", () => {
    const panama = findCountry("Panama");
    expect(panama).not.toBeNull();
    expect(countryFactLines(panama!, NOON_UTC).join(" ")).toContain(
      "Money: Balboa and US dollar."
    );
  });
});
