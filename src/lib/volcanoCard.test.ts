import { describe, expect, it } from "vitest";
import { volcanoCard } from "./volcanoCard";
import type { Volcano } from "./volcanoes";

function volcano(extra: Partial<Volcano> = {}): Volcano {
  return {
    name: "Fuji",
    lat: 35.361,
    lon: 138.728,
    type: "Stratovolcano",
    elevation: 3776,
    lastEruptionYear: 1707,
    country: "Japan",
    ...extra,
  };
}

describe("volcano card", () => {
  it("names the volcano, its type, and the last eruption", () => {
    expect(volcanoCard(volcano())).toEqual({
      title: "Fuji",
      fields: [
        { label: "Type", value: "Stratovolcano" },
        { label: "Last eruption", value: "1707" },
      ],
      note: undefined,
    });
  });

  it("says when the year was not recorded", () => {
    const card = volcanoCard(
      volcano({ type: null, lastEruptionYear: null, name: "Unnamed cone" })
    );
    expect(card.fields).toEqual([
      { label: "Type", value: "Not recorded" },
      { label: "Last eruption", value: "Year unknown" },
    ]);
    expect(card.note).toBe("The record shows it erupted, but gives no year.");
  });

  it("keeps a BCE year as BCE", () => {
    const card = volcanoCard(volcano({ lastEruptionYear: -9450 }));
    expect(card.fields[1]).toEqual({
      label: "Last eruption",
      value: "9450 BCE",
    });
  });
});
