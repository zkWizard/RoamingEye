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
  it("names the volcano in plain words", () => {
    expect(volcanoCard(volcano())).toEqual({
      title: "Fuji",
      fields: [
        { label: "Shape", value: "Steep cone" },
        { label: "Last eruption", value: "In 1707" },
        { label: "Height", value: "3,776 m above the sea" },
      ],
      note: "In Japan.",
    });
  });

  it("says when the year was not recorded", () => {
    const card = volcanoCard(
      volcano({
        type: null,
        lastEruptionYear: null,
        name: "Unnamed cone",
        elevation: null,
        country: null,
      })
    );
    expect(card.fields).toEqual([
      { label: "Shape", value: "Shape not recorded" },
      { label: "Last eruption", value: "Year not recorded" },
    ]);
    expect(card.note).toBe("The record shows it erupted, but gives no year.");
  });

  it("keeps a BCE year as BCE and a summit under the sea", () => {
    const card = volcanoCard(
      volcano({ lastEruptionYear: -9450, elevation: -1410, country: null })
    );
    expect(card.fields[1]).toEqual({
      label: "Last eruption",
      value: "In 9450 BCE",
    });
    expect(card.fields[2]).toEqual({
      label: "Height",
      value: "1,410 m under the sea",
    });
  });

  it("says when the catalog is unsure of the shape", () => {
    const card = volcanoCard(volcano({ type: "Stratovolcano(es)?" }));
    expect(card.fields[0]?.value).toBe(
      "Several steep cones, shape not certain"
    );
    expect(card.fields[0]?.value).not.toMatch(/\u2014|Stratovolcano/);
  });
});
