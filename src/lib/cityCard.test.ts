import { describe, expect, it } from "vitest";
import { cityCard, populationPhrase } from "./cityCard";
import type { City } from "./cities";

const tokyo: City = {
  name: "Tokyo",
  lat: 35.687,
  lon: 139.7495,
  country: "Japan",
  pop: 35676000,
  capital: true,
};

describe("city card", () => {
  it("names the city, country, population, and local time", () => {
    expect(cityCard(tokyo, "9:00 pm (UTC+9)")).toEqual({
      title: "Tokyo",
      fields: [
        { label: "Country", value: "Japan" },
        { label: "Population", value: "35.7 million" },
        { label: "Local time", value: "9:00 pm (UTC+9)" },
      ],
    });
  });

  it("says when a field was not recorded", () => {
    const card = cityCard(
      { ...tokyo, country: null, pop: null, name: "Outpost" },
      "Not available"
    );
    expect(card.fields[0]?.value).toBe("Not recorded");
    expect(card.fields[1]?.value).toBe("Not recorded");
  });

  it("formats smaller populations with commas", () => {
    expect(populationPhrase(356000)).toBe("356,000");
    expect(populationPhrase(1_000_000)).toBe("1 million");
    expect(populationPhrase(10_400_000)).toBe("10.4 million");
  });
});
