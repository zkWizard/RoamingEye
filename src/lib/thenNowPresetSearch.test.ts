import { describe, expect, it } from "vitest";
import type { SearchHit } from "./search/provider";
import { thenNowPresetSearchProvider } from "./thenNowPresetSearch";

async function hitsFor(query: string): Promise<readonly SearchHit[]> {
  return thenNowPresetSearchProvider().search(query);
}

describe("Then vs Now search provider", () => {
  it("offers the picker and every story for then vs now", async () => {
    const rows = await hitsFor("then vs now");
    expect(rows[0]?.data.type).toBe("then-now-picker");
    expect(rows.some((row) => row.title === "Las Vegas desert boom")).toBe(
      true
    );
    expect(rows.length).toBeGreaterThan(10);
  });

  it("offers a single story when the place name is typed", async () => {
    const rows = await hitsFor("Aral Sea shrinking");
    expect(rows[0]?.data).toEqual({
      type: "then-now-preset",
      presetId: "aral-sea",
    });
  });

  it("stays quiet for an unrelated place", async () => {
    expect(await hitsFor("Quito")).toEqual([]);
  });
});
