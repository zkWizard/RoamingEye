import { describe, expect, it } from "vitest";
import { matchKnownPlaces } from "./knownPlaces";

describe("known place fallback", () => {
  it("offers Austin, Texas when the world search is missing", () => {
    const hits = matchKnownPlaces("Austin");
    expect(hits[0]?.title).toBe("Austin");
    expect(hits[0]?.subtitle).toContain("Texas");
    expect(hits[0]?.data.type).toBe("place");
  });

  it("matches a prefix of at least three letters", () => {
    expect(matchKnownPlaces("aus")[0]?.title).toBe("Austin");
    expect(matchKnownPlaces("seat")[0]?.title).toBe("Seattle");
    expect(matchKnownPlaces("san").map((hit) => hit.title)).toEqual(
      expect.arrayContaining(["San Antonio", "San Diego"])
    );
  });

  it("ignores a two-letter scrap that only sits inside a city name", () => {
    expect(matchKnownPlaces("on")).toEqual([]);
    expect(matchKnownPlaces("as")).toEqual([]);
    expect(matchKnownPlaces("in")).toEqual([]);
  });

  it("stays quiet for a name it does not know", () => {
    expect(matchKnownPlaces("Zzzq")).toEqual([]);
  });

  it("covers well-known cities the local list lacks", () => {
    expect(matchKnownPlaces("Boston")[0]?.title).toBe("Boston");
    expect(matchKnownPlaces("Las Vegas")[0]?.title).toBe("Las Vegas");
    expect(matchKnownPlaces("Osaka")[0]?.title).toBe("Osaka");
    expect(matchKnownPlaces("Montreal")[0]?.title).toBe("Montreal");
  });
});
