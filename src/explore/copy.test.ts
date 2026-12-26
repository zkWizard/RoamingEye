import { describe, expect, it } from "vitest";
import {
  LOOK_HINT,
  fireChipTitle,
  fireTitle,
  plainName,
  stationTitle,
  stormLine,
  stormTitle,
  sunriseChipTitle,
  sunriseTitle,
  withArticle,
} from "./copy";

const sentences = [
  stormTitle("Philippines", true),
  stormTitle("Pacific Ocean", false),
  stormLine("KRISTINE", "Hurricane"),
  stormLine("", "Hurricane"),
  fireTitle("Australia", null),
  fireTitle("California", "PARK"),
  fireChipTitle("Chad", null, true),
  fireChipTitle("California", "PARK", true),
  stationTitle("Brazil"),
  stationTitle("Pacific Ocean"),
  sunriseTitle("Europe"),
  LOOK_HINT,
];

describe("explore copy", () => {
  it("speaks in everyday sentences", () => {
    expect(stormTitle("Philippines", true)).toBe(
      "A storm is spinning near the Philippines"
    );
    expect(stormTitle("Pacific Ocean", false)).toBe(
      "A storm is spinning over the Pacific Ocean"
    );
    expect(stormLine("KRISTINE", "Hurricane")).toBe(
      "Kristine is a hurricane. The gold line is where it has been."
    );
    expect(stormLine("BERTRAND", "Unknown")).toBe(
      "Bertrand is spinning there. The gold line is where it has been."
    );
    expect(fireTitle("Australia", null)).toBe("Fires burning in Australia");
    expect(fireTitle("the United States", "Park Fire")).toBe(
      "The Park Fire is burning in the United States"
    );
    expect(fireChipTitle("Chad", null, true)).toBe("Fires in Chad");
    expect(fireChipTitle("Chad", null, false)).toBe("Fires burning in Chad");
    expect(fireChipTitle("California", "PARK", true)).toBe("Park fire");
    expect(stationTitle("Brazil")).toBe(
      "The space station is over Brazil right now"
    );
    expect(sunriseTitle("Europe")).toBe("Sunrise is sweeping across Europe");
    expect(sunriseChipTitle()).toBe("Sunrise now");
    expect(LOOK_HINT).toBe("Drag the Earth to look around.");
  });

  it("keeps an article a place already has", () => {
    expect(withArticle("the United States")).toBe("the United States");
    expect(plainName("Sea of Japan")).toBe("Sea of Japan");
    expect(plainName("KRISTINE")).toBe("Kristine");
  });

  it("has no em dash", () => {
    for (const sentence of sentences) {
      expect(sentence).not.toMatch(/\u2014/);
    }
  });
});
