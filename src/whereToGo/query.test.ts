import { describe, expect, it } from "vitest";
import { parseWhereToGoQuery, whereToGoSubtitle } from "./query";

describe("where to go search queries", () => {
  it("opens the finder from everyday questions", () => {
    expect(parseWhereToGoQuery("where should I go")).toEqual({});
    expect(parseWhereToGoQuery("best weather now")).toEqual({});
    expect(parseWhereToGoQuery("sunny destinations")).toEqual({ mood: "warm" });
  });

  it("reads a month and a mood from the same question", () => {
    expect(parseWhereToGoQuery("warm places in December")).toEqual({
      month: 12,
      mood: "warm",
    });
    expect(parseWhereToGoQuery("snowy places in January")).toEqual({
      month: 1,
      mood: "snow",
    });
  });

  it("leaves ordinary place and weather searches alone", () => {
    expect(parseWhereToGoQuery("Paris")).toBeNull();
    expect(parseWhereToGoQuery("weather now")).toBeNull();
    expect(parseWhereToGoQuery("snow right now")).toBeNull();
  });

  it("writes a plain subtitle for the search row", () => {
    expect(whereToGoSubtitle({ month: 12, mood: "warm" })).toBe(
      "Warm places in December"
    );
  });
});
