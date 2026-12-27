import { describe, expect, it } from "vitest";
import { matchKnownPlaces } from "./knownPlaces";

describe("known place fallback", () => {
  it("offers Austin, Texas when the world search is missing", () => {
    const hits = matchKnownPlaces("Austin");
    expect(hits[0]?.title).toBe("Austin");
    expect(hits[0]?.subtitle).toContain("Texas");
    expect(hits[0]?.data.type).toBe("place");
  });

  it("stays quiet for a name it does not know", () => {
    expect(matchKnownPlaces("Zzzq")).toEqual([]);
  });
});
