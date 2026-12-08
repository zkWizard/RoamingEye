import { describe, expect, it } from "vitest";
import { followFactLine } from "./EntityCard";

describe("follow card fact line", () => {
  it("keeps altitude and speed, and leaves the catalog number for details", () => {
    expect(
      followFactLine([
        { label: "NORAD", value: "25544" },
        { label: "Altitude", value: "424 km" },
        { label: "Speed", value: "7.66 km/s" },
        { label: "Type", value: "Space stations" },
      ])
    ).toBe("424 km · 7.66 km/s");
  });

  it("uses the first two values when a card has no altitude", () => {
    expect(
      followFactLine([
        { label: "Name", value: "Aqua" },
        { label: "Group", value: "Imaging satellites" },
      ])
    ).toBe("Aqua · Imaging satellites");
  });
});
